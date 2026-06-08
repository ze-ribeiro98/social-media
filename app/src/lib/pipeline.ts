import { v4 as uuid } from "uuid";
import { readConfigs, readCreators, readVideos, writeVideos, readBrandProfile } from "./csv";
import { scrapeReels } from "./apify";
import { uploadVideo, analyzeVideo, analyzeVideoStructured } from "./gemini";
import { scrapeProfileReels, resolveVideoUrl, type YtdlpPlatform } from "./ytdlp";
import { scrapeInstagramProfileReels, resolveInstagramReel, isInstagramUrl } from "./instagram-api";
import { generateNewConcepts } from "./claude";
import { resolveInstagramPostUrl } from "./instagram-resolve";
import type {
  PipelineParams,
  PipelineProgress,
  Video,
  ActiveTask,
  Config,
  BrandProfile,
  ManualPipelineParams,
  CollectPipelineParams,
  AnalyzePipelineParams,
} from "./types";

const DEFAULT_VIDEO_CONCURRENCY = 3;

interface ScrapedVideo {
  videoUrl: string;
  postUrl: string;
  views: number;
  likes: number;
  comments: number;
  username: string;
  thumbnail: string;
  datePosted: string;
}

interface VideoProcessingOptions {
  concurrency: number;
  geminiDelayMs: number;
  structuredAnalysis: boolean;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

interface ProgressTracker {
  progress: PipelineProgress;
  emit: () => void;
  log: (msg: string) => void;
  addTask: (task: ActiveTask) => void;
  updateTask: (id: string, step: string) => void;
  removeTask: (id: string) => void;
}

function createProgressTracker(
  onProgress: (progress: PipelineProgress) => void,
  init: Partial<PipelineProgress> = {}
): ProgressTracker {
  const progress: PipelineProgress = {
    status: "running",
    phase: "scraping",
    activeTasks: [],
    creatorsCompleted: 0,
    creatorsTotal: 0,
    creatorsScraped: 0,
    videosAnalyzed: 0,
    videosTotal: 0,
    errors: [],
    log: [],
    ...init,
  };

  const emit = () => {
    onProgress({
      ...progress,
      activeTasks: [...progress.activeTasks],
      log: [...progress.log],
      errors: [...progress.errors],
    });
  };

  const log = (msg: string) => {
    progress.log.push(`[${new Date().toLocaleTimeString()}] ${msg}`);
    emit();
  };

  const addTask = (task: ActiveTask) => {
    progress.activeTasks.push(task);
    emit();
  };

  const updateTask = (id: string, step: string) => {
    const t = progress.activeTasks.find((t) => t.id === id);
    if (t) {
      t.step = step;
      emit();
    }
  };

  const removeTask = (id: string) => {
    progress.activeTasks = progress.activeTasks.filter((t) => t.id !== id);
    emit();
  };

  return { progress, emit, log, addTask, updateTask, removeTask };
}

async function runWithConcurrency<T>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<void>
): Promise<void> {
  let index = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (index < items.length) {
      const i = index++;
      await fn(items[i]);
    }
  });
  await Promise.all(workers);
}

async function processVideos(
  videos: ScrapedVideo[],
  config: Config,
  brandProfile: BrandProfile,
  configName: string,
  options: VideoProcessingOptions,
  progress: PipelineProgress,
  emit: () => void,
  log: (msg: string) => void,
  addTask: (task: ActiveTask) => void,
  updateTask: (id: string, step: string) => void,
  removeTask: (id: string) => void
): Promise<Video[]> {
  const newVideos: Video[] = [];
  const { concurrency, geminiDelayMs, structuredAnalysis } = options;

  const processOne = async (video: ScrapedVideo) => {
    const taskId = `video-${uuid().slice(0, 8)}`;
    const label = `${video.views.toLocaleString()} views`;

    try {
      addTask({ id: taskId, creator: video.username, step: "Downloading", views: video.views });

      const videoResponse = await fetch(video.videoUrl);
      if (!videoResponse.ok) throw new Error(`Download failed: ${videoResponse.status}`);
      const videoBuffer = Buffer.from(await videoResponse.arrayBuffer());
      const contentType = videoResponse.headers.get("content-type") || "video/mp4";

      updateTask(taskId, "Uploading to Gemini");
      log(`@${video.username} (${label}): uploading to Gemini`);

      const fileData = await uploadVideo(videoBuffer, contentType);

      if (geminiDelayMs > 0) await sleep(geminiDelayMs);

      updateTask(taskId, "Gemini analyzing");
      log(`@${video.username} (${label}): Gemini analyzing`);

      const analysis = await analyzeVideo(
        fileData.uri,
        fileData.mimeType,
        config.analysisInstruction
      );

      let visualAnalysisJson: string | undefined;
      if (structuredAnalysis) {
        if (geminiDelayMs > 0) await sleep(geminiDelayMs);
        updateTask(taskId, "Gemini structured analysis");
        log(`@${video.username} (${label}): Gemini structured JSON`);
        const visual = await analyzeVideoStructured(fileData.uri, fileData.mimeType);
        visualAnalysisJson = JSON.stringify(visual);
      }

      if (geminiDelayMs > 0) await sleep(geminiDelayMs);

      updateTask(taskId, "Claude generating concepts");
      log(`@${video.username} (${label}): Claude generating concepts`);

      const { concepts: newConcepts } = await generateNewConcepts(
        analysis,
        config.newConceptsInstruction,
        brandProfile
      );

      const videoRecord: Video = {
        id: uuid(),
        link: video.postUrl,
        thumbnail: video.thumbnail,
        creator: video.username,
        category: "",
        views: video.views,
        likes: video.likes,
        comments: video.comments,
        analysis,
        newConcepts,
        visualAnalysis: visualAnalysisJson,
        datePosted: video.datePosted,
        dateAdded: new Date().toISOString().slice(0, 10),
        configName,
        starred: false,
      };

      newVideos.push(videoRecord);
      progress.videosAnalyzed++;
      removeTask(taskId);
      log(`@${video.username} (${label}): done`);
      emit();
    } catch (err) {
      removeTask(taskId);
      const msg = `@${video.username} (${label}): ${err instanceof Error ? err.message : err}`;
      progress.errors.push(msg);
      log(`Error — ${msg}`);
      emit();
    }
  };

  if (concurrency <= 1) {
    for (const video of videos) {
      await processOne(video);
    }
  } else {
    await runWithConcurrency(videos, concurrency, processOne);
  }

  return newVideos;
}

export async function runPipeline(
  params: PipelineParams,
  onProgress: (progress: PipelineProgress) => void
): Promise<void> {
  const progress: PipelineProgress = {
    status: "running",
    phase: "scraping",
    activeTasks: [],
    creatorsCompleted: 0,
    creatorsTotal: 0,
    creatorsScraped: 0,
    videosAnalyzed: 0,
    videosTotal: 0,
    errors: [],
    log: [],
  };

  const emit = () => {
    onProgress({
      ...progress,
      activeTasks: [...progress.activeTasks],
      log: [...progress.log],
      errors: [...progress.errors],
    });
  };

  const log = (msg: string) => {
    progress.log.push(`[${new Date().toLocaleTimeString()}] ${msg}`);
    emit();
  };

  const addTask = (task: ActiveTask) => {
    progress.activeTasks.push(task);
    emit();
  };

  const updateTask = (id: string, step: string) => {
    const t = progress.activeTasks.find((t) => t.id === id);
    if (t) {
      t.step = step;
      emit();
    }
  };

  const removeTask = (id: string) => {
    progress.activeTasks = progress.activeTasks.filter((t) => t.id !== id);
    emit();
  };

  const videoConcurrency = params.videoConcurrency ?? DEFAULT_VIDEO_CONCURRENCY;
  const geminiDelayMs = params.geminiDelayMs ?? 0;
  const discoveryMethod = params.discoveryMethod ?? "ytdlp";

  try {
    const configs = readConfigs();
    const config = configs.find((c) => c.configName === params.configName);
    if (!config) throw new Error(`Config "${params.configName}" not found`);

    const brandProfile = readBrandProfile();
    const structuredAnalysis = config.structuredAnalysis === true;
    log(`Loaded config: ${config.configName}`);
    log(`Discovery: ${discoveryMethod}${structuredAnalysis ? " | structured visual analysis ON" : ""}`);
    if (geminiDelayMs > 0) {
      log(`Gemini throttle: ${geminiDelayMs}ms delay between API steps`);
    }

    const allCreators = readCreators();
    const creators = allCreators.filter((c) => c.category === config.creatorsCategory);
    if (creators.length === 0) {
      throw new Error(`No creators found for category "${config.creatorsCategory}"`);
    }

    progress.creatorsTotal = creators.length;
    log(`Found ${creators.length} creators — scraping all in parallel`);
    emit();

    progress.phase = "scraping";
    const cutoffDate = new Date(Date.now() - params.nDays * 24 * 60 * 60 * 1000);
    const allTopVideos: ScrapedVideo[] = [];

    const scrapeResults = await Promise.allSettled(
      creators.map(async (creator) => {
        const taskId = `scrape-${creator.username}`;
        addTask({ id: taskId, creator: creator.username, step: "Scraping reels" });

        let topVideos: ScrapedVideo[];

        if (discoveryMethod === "ytdlp") {
          const platform: YtdlpPlatform = config.creatorsCategory.toLowerCase().includes("tiktok")
            ? "tiktok"
            : "instagram";
          const scraped = await scrapeProfileReels(
            creator.username,
            platform,
            params.maxVideos,
            params.nDays
          );
          updateTask(taskId, `Found ${scraped.length} reels (yt-dlp)`);

          const filtered = scraped.filter((v) => {
            if (!v.datePosted) return true;
            return new Date(v.datePosted) >= cutoffDate;
          });
          filtered.sort((a, b) => b.views - a.views);
          topVideos = filtered.slice(0, params.topK);
        } else {
          const reels = await scrapeReels(creator.username, params.maxVideos, params.nDays);
          updateTask(taskId, `Found ${reels.length} reels (Apify)`);

          const videos = reels
            .filter((r) => r.videoUrl && r.timestamp)
            .map((r) => ({
              videoUrl: r.videoUrl,
              postUrl: r.url,
              views: r.videoPlayCount || 0,
              likes: r.likesCount || 0,
              comments: r.commentsCount || 0,
              username: r.ownerUsername || creator.username,
              thumbnail: r.images?.[0] || "",
              datePosted: r.timestamp?.split("T")[0] || "",
              timestamp: new Date(r.timestamp),
            }))
            .filter((v) => v.timestamp >= cutoffDate);

          videos.sort((a, b) => b.views - a.views);
          topVideos = videos.slice(0, params.topK).map(({ timestamp: _t, ...v }) => v);
        }

        updateTask(taskId, `Top ${topVideos.length} selected`);
        log(`@${creator.username}: top ${topVideos.length} selected`);

        removeTask(taskId);
        progress.creatorsScraped++;
        emit();

        return { creator: creator.username, videos: topVideos };
      })
    );

    for (const result of scrapeResults) {
      if (result.status === "fulfilled") {
        for (const v of result.value.videos) {
          allTopVideos.push(v);
        }
        progress.creatorsCompleted++;
      } else {
        const msg = `Scraping error: ${result.reason instanceof Error ? result.reason.message : result.reason}`;
        progress.errors.push(msg);
        log(msg);
        progress.creatorsCompleted++;
      }
    }

    progress.videosTotal = allTopVideos.length;
    log(
      `Scraping done. ${allTopVideos.length} videos to analyze (${videoConcurrency} worker${videoConcurrency > 1 ? "s" : ""})`
    );
    emit();

    progress.phase = "analyzing";
    emit();

    const newVideos = await processVideos(
      allTopVideos,
      config,
      brandProfile,
      params.configName,
      { concurrency: videoConcurrency, geminiDelayMs, structuredAnalysis },
      progress,
      emit,
      log,
      addTask,
      updateTask,
      removeTask
    );

    if (newVideos.length > 0) {
      const existing = readVideos();
      writeVideos([...existing, ...newVideos]);
    }

    progress.phase = "done";
    progress.status = "completed";
    log(
      `Pipeline complete! ${progress.videosAnalyzed}/${progress.videosTotal} videos analyzed, ${progress.errors.length} errors.`
    );
    emit();
  } catch (err) {
    progress.status = "error";
    const msg = `Pipeline error: ${err instanceof Error ? err.message : err}`;
    progress.errors.push(msg);
    log(msg);
    emit();
  }
}

export async function runManualPipeline(
  params: ManualPipelineParams,
  onProgress: (progress: PipelineProgress) => void
): Promise<void> {
  const progress: PipelineProgress = {
    status: "running",
    phase: "scraping",
    activeTasks: [],
    creatorsCompleted: 0,
    creatorsTotal: params.urls.length,
    creatorsScraped: 0,
    videosAnalyzed: 0,
    videosTotal: 0,
    errors: [],
    log: [],
  };

  const emit = () => {
    onProgress({
      ...progress,
      activeTasks: [...progress.activeTasks],
      log: [...progress.log],
      errors: [...progress.errors],
    });
  };

  const log = (msg: string) => {
    progress.log.push(`[${new Date().toLocaleTimeString()}] ${msg}`);
    emit();
  };

  const addTask = (task: ActiveTask) => {
    progress.activeTasks.push(task);
    emit();
  };

  const updateTask = (id: string, step: string) => {
    const t = progress.activeTasks.find((t) => t.id === id);
    if (t) {
      t.step = step;
      emit();
    }
  };

  const removeTask = (id: string) => {
    progress.activeTasks = progress.activeTasks.filter((t) => t.id !== id);
    emit();
  };

  const geminiDelayMs = params.geminiDelayMs ?? 4000;

  try {
    const configs = readConfigs();
    const config = configs.find((c) => c.configName === params.configName);
    if (!config) throw new Error(`Config "${params.configName}" not found`);

    const brandProfile = readBrandProfile();
    const structuredAnalysis =
      params.structuredAnalysis ?? config.structuredAnalysis === true;
    log(`Manual import — config: ${config.configName}`);
    log(`${params.urls.length} URL(s) — yt-dlp (Instagram + TikTok)`);
    if (structuredAnalysis) log("Análise visual estruturada: ON");
    log(`Gemini throttle: ${geminiDelayMs}ms entre passos (free tier)`);

    const resolvedVideos: ScrapedVideo[] = [];

    for (let i = 0; i < params.urls.length; i++) {
      const url = params.urls[i];
      const taskId = `resolve-${i}`;
      addTask({ id: taskId, creator: url.slice(0, 40), step: "A resolver URL" });

      try {
        const resolved = await resolveInstagramPostUrl(url);
        resolvedVideos.push({
          videoUrl: resolved.videoUrl,
          postUrl: resolved.postUrl,
          views: resolved.views ?? 0,
          likes: resolved.likes ?? 0,
          comments: resolved.comments ?? 0,
          username: resolved.username,
          thumbnail: resolved.thumbnail,
          datePosted: new Date().toISOString().slice(0, 10),
        });
        log(`Resolvido: @${resolved.username} — ${resolved.postUrl}`);
        progress.creatorsScraped++;
        progress.creatorsCompleted++;
      } catch (err) {
        const msg = `${url}: ${err instanceof Error ? err.message : err}`;
        progress.errors.push(msg);
        log(`Erro — ${msg}`);
        progress.creatorsCompleted++;
      }

      removeTask(taskId);
      emit();
    }

    progress.videosTotal = resolvedVideos.length;
    if (resolvedVideos.length === 0) {
      throw new Error("Nenhum URL foi resolvido com sucesso");
    }

    progress.phase = "analyzing";
    log(`${resolvedVideos.length} vídeo(s) prontos para análise (sequencial)`);
    emit();

    const newVideos = await processVideos(
      resolvedVideos,
      config,
      brandProfile,
      params.configName,
      { concurrency: 1, geminiDelayMs, structuredAnalysis },
      progress,
      emit,
      log,
      addTask,
      updateTask,
      removeTask
    );

    if (newVideos.length > 0) {
      const existing = readVideos();
      writeVideos([...existing, ...newVideos]);
    }

    progress.phase = "done";
    progress.status = "completed";
    log(
      `Importação concluída! ${progress.videosAnalyzed}/${progress.videosTotal} vídeos analisados, ${progress.errors.length} erros.`
    );
    emit();
  } catch (err) {
    progress.status = "error";
    const msg = `Import error: ${err instanceof Error ? err.message : err}`;
    progress.errors.push(msg);
    log(msg);
    emit();
  }
}

function buildCollectedVideo(s: ScrapedVideo, category: string): Video {
  return {
    id: uuid(),
    link: s.postUrl,
    thumbnail: s.thumbnail,
    creator: s.username,
    category,
    views: s.views,
    likes: s.likes,
    comments: s.comments,
    analysis: "",
    newConcepts: "",
    visualAnalysis: "",
    datePosted: s.datePosted,
    dateAdded: new Date().toISOString().slice(0, 10),
    configName: "",
    starred: false,
  };
}

/** Collect raw videos only (no AI). By category (profile scrape) or by URLs. */
export async function runCollectPipeline(
  params: CollectPipelineParams,
  onProgress: (progress: PipelineProgress) => void
): Promise<void> {
  const { progress, emit, log, addTask, updateTask, removeTask } =
    createProgressTracker(onProgress);

  try {
    const existing = readVideos();
    const existingLinks = new Set(existing.map((v) => v.link));
    const cutoffDate = new Date(Date.now() - params.nDays * 24 * 60 * 60 * 1000);
    const collected: Video[] = [];

    if (params.category) {
      const category = params.category;
      const creators = readCreators().filter((c) => c.category === category);
      if (creators.length === 0) {
        throw new Error(`Sem criadores na categoria "${category}"`);
      }
      const platform: YtdlpPlatform = category.toLowerCase().includes("tiktok")
        ? "tiktok"
        : "instagram";

      progress.creatorsTotal = creators.length;
      log(`Categoria "${category}" — ${creators.length} criadores (${platform})`);
      emit();

      const results = await Promise.allSettled(
        creators.map(async (creator) => {
          const taskId = `scrape-${creator.username}`;
          addTask({ id: taskId, creator: creator.username, step: "A recolher reels" });

          const scraped =
            platform === "instagram"
              ? await scrapeInstagramProfileReels(creator.username, params.maxVideos, params.nDays)
              : await scrapeProfileReels(
                  creator.username,
                  platform,
                  params.maxVideos,
                  params.nDays,
                  false
                );
          // scrapeInstagramProfileReels already sorts by views and caps per creator.
          // For yt-dlp (TikTok) we still need to filter and sort here.
          const filtered = scraped.filter((v) => {
            if (v.datePosted && new Date(v.datePosted) < cutoffDate) return false;
            if (params.minViews && v.views < params.minViews) return false;
            if (params.minLikes && v.likes < params.minLikes) return false;
            return true;
          });
          filtered.sort((a, b) => b.views - a.views);
          // No topK slice — save every video that passes the filters.
          const top = filtered;

          updateTask(taskId, `${top.length} reels recolhidos`);
          log(`@${creator.username}: ${top.length} reels recolhidos`);
          removeTask(taskId);
          progress.creatorsScraped++;
          emit();
          return top;
        })
      );

      for (const r of results) {
        if (r.status === "fulfilled") {
          for (const s of r.value) collected.push(buildCollectedVideo(s, category));
          progress.creatorsCompleted++;
        } else {
          const msg = `Erro: ${r.reason instanceof Error ? r.reason.message : r.reason}`;
          progress.errors.push(msg);
          log(msg);
          progress.creatorsCompleted++;
        }
      }
    } else if (params.urls?.length) {
      progress.creatorsTotal = params.urls.length;
      log(`A recolher ${params.urls.length} URL(s)`);
      emit();

      for (let i = 0; i < params.urls.length; i++) {
        const url = params.urls[i];
        const taskId = `resolve-${i}`;
        addTask({ id: taskId, creator: url.slice(0, 40), step: "A resolver URL" });
        try {
          const resolved = await resolveInstagramPostUrl(url);
          collected.push(
            buildCollectedVideo(
              {
                videoUrl: resolved.videoUrl,
                postUrl: resolved.postUrl,
                views: resolved.views ?? 0,
                likes: resolved.likes ?? 0,
                comments: resolved.comments ?? 0,
                username: resolved.username,
                thumbnail: resolved.thumbnail,
                datePosted: new Date().toISOString().slice(0, 10),
              },
              ""
            )
          );
          log(`Recolhido: @${resolved.username}`);
          progress.creatorsScraped++;
        } catch (err) {
          const msg = `${url}: ${err instanceof Error ? err.message : err}`;
          progress.errors.push(msg);
          log(`Erro — ${msg}`);
        }
        progress.creatorsCompleted++;
        removeTask(taskId);
        emit();
      }
    } else {
      throw new Error("Indica uma categoria ou pelo menos um URL");
    }

    const fresh = collected.filter((v) => !existingLinks.has(v.link));
    const duplicates = collected.length - fresh.length;
    progress.videosTotal = collected.length;
    progress.videosAnalyzed = fresh.length;

    if (fresh.length > 0) writeVideos([...existing, ...fresh]);

    progress.phase = "done";
    progress.status = "completed";
    log(
      `Recolha concluída! ${fresh.length} vídeos novos${
        duplicates > 0 ? ` (${duplicates} já existiam)` : ""
      }. Analisa-os na página Vídeos.`
    );
    emit();
  } catch (err) {
    progress.status = "error";
    const msg = `Erro na recolha: ${err instanceof Error ? err.message : err}`;
    progress.errors.push(msg);
    log(msg);
    emit();
  }
}

async function resolveAndDownload(
  link: string,
  instagram: boolean
): Promise<{ buffer: Buffer; contentType: string }> {
  const resolved = instagram
    ? await resolveInstagramReel(link)
    : await resolveVideoUrl(link);

  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 60_000);
  try {
    const res = await fetch(resolved.videoUrl, {
      signal: abort.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      },
    });
    if (!res.ok) throw new Error(`Download falhou: ${res.status}`);
    return {
      buffer: Buffer.from(await res.arrayBuffer()),
      contentType: res.headers.get("content-type") || "video/mp4",
    };
  } finally {
    clearTimeout(timer);
  }
}

/** Analyze already-collected videos with a chosen config (Gemini + Claude). */
export async function runAnalyzePipeline(
  params: AnalyzePipelineParams,
  onProgress: (progress: PipelineProgress) => void
): Promise<void> {
  const { progress, emit, log, addTask, updateTask, removeTask } =
    createProgressTracker(onProgress, { phase: "analyzing" });

  const geminiDelayMs = params.geminiDelayMs ?? 4000;

  try {
    const configs = readConfigs();
    const config = configs.find((c) => c.configName === params.configName);
    if (!config) throw new Error(`Config "${params.configName}" não encontrada`);

    const brandProfile = readBrandProfile();
    const onlyVisualAnalysis = params.onlyVisualAnalysis === true;
    const structuredAnalysis =
      onlyVisualAnalysis || (params.structuredAnalysis ?? config.structuredAnalysis === true);
    const skipConcepts = onlyVisualAnalysis || params.skipConcepts === true;
    const visualAnalysisPrompt = config.visualAnalysisPrompt?.trim() || undefined;

    const allVideos = readVideos();
    const targets = allVideos.filter((v) => params.videoIds.includes(v.id));
    if (targets.length === 0) throw new Error("Nenhum vídeo selecionado para análise");

    progress.videosTotal = targets.length;
    if (onlyVisualAnalysis) {
      log(`Análise visual retroativa: ${targets.length} vídeo(s) com config "${config.configName}"`);
      log("Modo: apenas Gemini visual (sem texto Gemini, sem conceitos Claude)");
    } else {
      log(`Análise de ${targets.length} vídeo(s) com config "${config.configName}"`);
      if (structuredAnalysis) log("Análise visual estruturada: ON");
      if (skipConcepts) log("Conceitos Claude: desligado (modo poupança)");
    }
    if (!skipConcepts) {
      progress.tokenUsage = { inputTokens: 0, outputTokens: 0, estimatedCostUsd: 0 };
    }
    emit();

    for (const target of targets) {
      const taskId = `analyze-${target.id.slice(0, 8)}`;
      const label = `${target.views.toLocaleString()} views`;
      addTask({ id: taskId, creator: target.creator, step: "A resolver vídeo", views: target.views });

      try {
        updateTask(taskId, "A resolver e descarregar vídeo");
        const instagram = isInstagramUrl(target.link);
        let videoBuffer!: Buffer;
        let contentType = "video/mp4";
        for (let attempt = 1; attempt <= 3; attempt++) {
          try {
            const dl = await resolveAndDownload(target.link, instagram);
            videoBuffer = dl.buffer;
            contentType = dl.contentType;
            break;
          } catch (err) {
            if (attempt === 3) throw err;
            log(`@${target.creator} (${label}): tentativa ${attempt} falhou — nova tentativa em 4 s...`);
            await sleep(4000);
          }
        }

        updateTask(taskId, "Upload para Gemini");
        const fileData = await uploadVideo(videoBuffer, contentType);
        if (geminiDelayMs > 0) await sleep(geminiDelayMs);

        let analysis = target.analysis; // preserve existing analysis in onlyVisualAnalysis mode
        if (!onlyVisualAnalysis) {
          updateTask(taskId, "Gemini a analisar");
          log(`@${target.creator} (${label}): Gemini`);
          analysis = await analyzeVideo(
            fileData.uri,
            fileData.mimeType,
            config.analysisInstruction
          );
          if (geminiDelayMs > 0) await sleep(geminiDelayMs);
        }

        let visualAnalysisJson = "";
        if (structuredAnalysis) {
          if (!onlyVisualAnalysis && geminiDelayMs > 0) await sleep(geminiDelayMs);
          updateTask(taskId, "Gemini análise visual");
          log(`@${target.creator} (${label}): Gemini análise visual`);
          const visual = await analyzeVideoStructured(
            fileData.uri,
            fileData.mimeType,
            3,
            visualAnalysisPrompt
          );
          visualAnalysisJson = JSON.stringify(visual);
        }

        let newConcepts = target.newConcepts; // preserve existing concepts in onlyVisualAnalysis mode
        if (!skipConcepts) {
          if (geminiDelayMs > 0) await sleep(geminiDelayMs);
          updateTask(taskId, "Claude a gerar conceitos");
          log(`@${target.creator} (${label}): Claude`);
          const result = await generateNewConcepts(
            analysis,
            config.newConceptsInstruction,
            brandProfile
          );
          newConcepts = result.concepts;
          if (progress.tokenUsage) {
            progress.tokenUsage.inputTokens += result.usage.inputTokens;
            progress.tokenUsage.outputTokens += result.usage.outputTokens;
            // Claude Sonnet 4.6: $3/MTok input, $15/MTok output
            progress.tokenUsage.estimatedCostUsd =
              (progress.tokenUsage.inputTokens / 1_000_000) * 3 +
              (progress.tokenUsage.outputTokens / 1_000_000) * 15;
          }
        }

        // Re-read to avoid clobbering concurrent edits, update this video, persist
        const all = readVideos();
        const idx = all.findIndex((v) => v.id === target.id);
        if (idx !== -1) {
          all[idx] = {
            ...all[idx],
            analysis,
            newConcepts,
            visualAnalysis: visualAnalysisJson,
            configName: params.configName,
          };
          writeVideos(all);
        }

        progress.videosAnalyzed++;
        removeTask(taskId);
        log(`@${target.creator} (${label}): concluído`);
        emit();
      } catch (err) {
        removeTask(taskId);
        const msg = `@${target.creator} (${label}): ${err instanceof Error ? err.message : err}`;
        progress.errors.push(msg);
        log(`Erro — ${msg}`);
        emit();
      }
    }

    progress.phase = "done";
    progress.status = "completed";
    log(
      `Análise concluída! ${progress.videosAnalyzed}/${progress.videosTotal} vídeos, ${progress.errors.length} erros.`
    );
    emit();
  } catch (err) {
    progress.status = "error";
    const msg = `Erro na análise: ${err instanceof Error ? err.message : err}`;
    progress.errors.push(msg);
    log(msg);
    emit();
  }
}
