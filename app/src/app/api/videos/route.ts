import { NextResponse } from "next/server";
import { readVideos, writeVideos, deleteVideo, deleteVideosByCategory, deleteAllVideos, getVideoStats } from "@/lib/csv";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  if (searchParams.get("stats") === "1") {
    return NextResponse.json(getVideoStats());
  }

  const configName = searchParams.get("configName");
  const creator = searchParams.get("creator");

  let videos = readVideos();

  if (configName) videos = videos.filter((v) => v.configName === configName);
  if (creator) videos = videos.filter((v) => v.creator === creator);

  // Sort by dateAdded desc, then views desc
  videos.sort((a, b) => {
    const dateDiff = (b.dateAdded || "").localeCompare(a.dateAdded || "");
    if (dateDiff !== 0) return dateDiff;
    return b.views - a.views;
  });

  return NextResponse.json(videos);
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const all = searchParams.get("all");
  const category = searchParams.get("category");
  const ids = searchParams.get("ids"); // comma-separated bulk delete

  if (id) {
    const removed = deleteVideo(id);
    return NextResponse.json({ removed });
  }
  if (ids) {
    let count = 0;
    for (const vid of ids.split(",").filter(Boolean)) {
      if (deleteVideo(vid.trim())) count++;
    }
    return NextResponse.json({ removed: count });
  }
  if (all === "true") {
    const removed = deleteAllVideos();
    return NextResponse.json({ removed });
  }
  if (category) {
    const removed = deleteVideosByCategory(category);
    return NextResponse.json({ removed });
  }
  return NextResponse.json({ error: "Provide ?id=X, ?ids=X,Y, ?all=true or ?category=X" }, { status: 400 });
}

export async function PATCH(request: Request) {
  const { id, starred } = await request.json();
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const videos = readVideos();
  const video = videos.find((v) => v.id === id);
  if (!video) return NextResponse.json({ error: "not found" }, { status: 404 });

  video.starred = starred;
  writeVideos(videos);
  return NextResponse.json(video);
}
