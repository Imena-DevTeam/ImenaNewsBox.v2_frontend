import type { ImageSource } from "@/types/media";
import { blogReunion, dashboardFamilyGathering, handover2 } from "@/lib/images";

export interface Moment {
  title: string;
  poster: ImageSource;
  alt: string;
  /** A short reel; served from public/videos. */
  video: string;
  /** WebVTT captions for the reel. */
  captions: string;
  /** Running time, for the badge on the card. */
  duration: string;
}

/* TODO: the family's own video. Until the gallery API serves it, each moment
   is a short reel made from that gathering's photographs, so the player has
   something true to play. */
export const MOMENTS: Moment[] = [
  {
    title: "Weekly family gathering",
    poster: dashboardFamilyGathering,
    alt: "Family members gathered outside a brick school building",
    video: "/videos/weekly-gathering.webm",
    captions: "/videos/weekly-gathering.vtt",
    duration: "0:10",
  },
  {
    title: "The handover evening",
    poster: handover2,
    alt: "Family members celebrating a handover together",
    video: "/videos/handover-evening.webm",
    captions: "/videos/handover-evening.vtt",
    duration: "0:10",
  },
  {
    title: "Reunion day",
    poster: blogReunion,
    alt: "The extended family posing together at a reunion",
    video: "/videos/reunion-day.webm",
    captions: "/videos/reunion-day.vtt",
    duration: "0:10",
  },
];
