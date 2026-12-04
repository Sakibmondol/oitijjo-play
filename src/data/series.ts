import thumb1 from "@/assets/series-thumb-1.jpg";
import thumb2 from "@/assets/series-thumb-2.jpg";
import thumb3 from "@/assets/series-thumb-3.jpg";
import thumb4 from "@/assets/series-thumb-4.jpg";
import thumb5 from "@/assets/series-thumb-5.jpg";
import thumb6 from "@/assets/series-thumb-6.jpg";

export interface Episode {
  id: string;
  number: number;
  title: string;
  duration: string;
  thumbnail: string;
  isPremium: boolean;
  videoUrl?: string;
  r2MovieId?: string;
  b2MovieId?: string;
}

export interface Season {
  id: string;
  number: number;
  title: string;
  episodes: Episode[];
}

export interface Series {
  id: string;
  title: string;
  description: string;
  thumbnail: string;
  genre: string[];
  rating: number;
  releaseDate: string;
  status: "Running" | "Completed";
  seasons: Season[];
  views: number;
  isTrending: boolean;
  isHomeBanner?: boolean;
  /** @deprecated Use seasons instead */
  episodes?: Episode[];
}

export const seriesData: Series[] = [
  {
    id: "1",
    title: "ছায়া",
    description: "একটি রহস্যময় শহরে হারিয়ে যাওয়া এক তরুণীর গল্প। অন্ধকারের আড়ালে লুকিয়ে থাকা সত্য উন্মোচনের এক শ্বাসরুদ্ধকর যাত্রা।",
    thumbnail: thumb1,
    genre: ["Thriller", "Mystery"],
    rating: 4.8,
    releaseDate: "2025-12-01",
    status: "Running",
    views: 125000,
    isTrending: true,
    seasons: [
      {
        id: "1-s1",
        number: 1,
        title: "সিজন ১",
        episodes: [
          { id: "1-1-1", number: 1, title: "প্রথম রাত", duration: "42 min", thumbnail: thumb1, isPremium: false },
          { id: "1-1-2", number: 2, title: "অন্ধকারের ডাক", duration: "38 min", thumbnail: thumb1, isPremium: false },
          { id: "1-1-3", number: 3, title: "চোরাগলি", duration: "45 min", thumbnail: thumb1, isPremium: true },
          { id: "1-1-4", number: 4, title: "শেষ সূত্র", duration: "50 min", thumbnail: thumb1, isPremium: true },
        ],
      },
      {
        id: "1-s2",
        number: 2,
        title: "সিজন ২",
        episodes: [
          { id: "1-2-1", number: 1, title: "নতুন শুরু", duration: "44 min", thumbnail: thumb1, isPremium: false },
          { id: "1-2-2", number: 2, title: "গোপন পথ", duration: "40 min", thumbnail: thumb1, isPremium: true },
        ],
      },
    ],
  },
  {
    id: "2",
    title: "পলাতক",
    description: "দুই বন্ধুর পালিয়ে বেড়ানোর গল্প। পুলিশের তাড়া, বিশ্বাসঘাতকতা আর অপ্রত্যাশিত মোড় — এক অ্যাকশন-প্যাকড থ্রিলার।",
    thumbnail: thumb2,
    genre: ["Action", "Drama"],
    rating: 4.5,
    releaseDate: "2025-11-15",
    status: "Running",
    views: 98000,
    isTrending: true,
    seasons: [
      {
        id: "2-s1",
        number: 1,
        title: "সিজন ১",
        episodes: [
          { id: "2-1-1", number: 1, title: "পলায়ন", duration: "40 min", thumbnail: thumb2, isPremium: false },
          { id: "2-1-2", number: 2, title: "লুকোচুরি", duration: "44 min", thumbnail: thumb2, isPremium: false },
          { id: "2-1-3", number: 3, title: "বিশ্বাসঘাতক", duration: "39 min", thumbnail: thumb2, isPremium: true },
        ],
      },
    ],
  },
  {
    id: "3",
    title: "প্রেমের রঙ",
    description: "দুটি আলাদা জগতের দুই মানুষের ভালোবাসার গল্প। সমাজের বাধা পেরিয়ে ভালোবাসার জয়ের এক মনোরম কাহিনী।",
    thumbnail: thumb3,
    genre: ["Romance", "Drama"],
    rating: 4.3,
    releaseDate: "2025-10-20",
    status: "Completed",
    views: 210000,
    isTrending: false,
    seasons: [
      {
        id: "3-s1",
        number: 1,
        title: "সিজন ১",
        episodes: [
          { id: "3-1-1", number: 1, title: "প্রথম দেখা", duration: "35 min", thumbnail: thumb3, isPremium: false },
          { id: "3-1-2", number: 2, title: "দূরত্ব", duration: "42 min", thumbnail: thumb3, isPremium: false },
          { id: "3-1-3", number: 3, title: "মিলন", duration: "48 min", thumbnail: thumb3, isPremium: false },
          { id: "3-1-4", number: 4, title: "চিরন্তন", duration: "55 min", thumbnail: thumb3, isPremium: true },
        ],
      },
    ],
  },
  {
    id: "4",
    title: "ভূতুড়ে বাড়ি",
    description: "পুরোনো এক জমিদার বাড়িতে আটকে পড়া একদল তরুণের ভয়ংকর অভিজ্ঞতা। প্রতিটি ঘরে লুকিয়ে আছে এক একটি রহস্য।",
    thumbnail: thumb4,
    genre: ["Horror", "Thriller"],
    rating: 4.6,
    releaseDate: "2026-01-10",
    status: "Running",
    views: 87000,
    isTrending: true,
    seasons: [
      {
        id: "4-s1",
        number: 1,
        title: "সিজন ১",
        episodes: [
          { id: "4-1-1", number: 1, title: "আগমন", duration: "38 min", thumbnail: thumb4, isPremium: false },
          { id: "4-1-2", number: 2, title: "প্রথম রাত", duration: "42 min", thumbnail: thumb4, isPremium: true },
        ],
      },
    ],
  },
  {
    id: "5",
    title: "গোয়েন্দা",
    description: "ঢাকা শহরের সবচেয়ে বিখ্যাত প্রাইভেট ডিটেকটিভের জটিল কেস সমাধানের গল্প। রহস্য, সাসপেন্স আর অপরাধ জগতের এক অন্ধকার যাত্রা।",
    thumbnail: thumb5,
    genre: ["Crime", "Mystery"],
    rating: 4.7,
    releaseDate: "2025-09-05",
    status: "Completed",
    views: 320000,
    isTrending: false,
    seasons: [
      {
        id: "5-s1",
        number: 1,
        title: "সিজন ১",
        episodes: [
          { id: "5-1-1", number: 1, title: "প্রথম কেস", duration: "45 min", thumbnail: thumb5, isPremium: false },
          { id: "5-1-2", number: 2, title: "সন্দেহভাজন", duration: "42 min", thumbnail: thumb5, isPremium: false },
          { id: "5-1-3", number: 3, title: "ফাঁদ", duration: "50 min", thumbnail: thumb5, isPremium: true },
        ],
      },
      {
        id: "5-s2",
        number: 2,
        title: "সিজন ২",
        episodes: [
          { id: "5-2-1", number: 1, title: "নতুন কেস", duration: "48 min", thumbnail: thumb5, isPremium: false },
          { id: "5-2-2", number: 2, title: "সত্যের মুখোমুখি", duration: "55 min", thumbnail: thumb5, isPremium: true },
          { id: "5-2-3", number: 3, title: "শেষ পর্ব", duration: "60 min", thumbnail: thumb5, isPremium: true },
        ],
      },
    ],
  },
  {
    id: "6",
    title: "নক্ষত্রলোক",
    description: "২০৫০ সালে মানবজাতি মহাকাশে নতুন গ্রহ আবিষ্কার করে। এক সাহসী অভিযাত্রী দলের অজানা গ্রহে পা রাখার রোমাঞ্চকর কাহিনী।",
    thumbnail: thumb6,
    genre: ["Sci-Fi", "Adventure"],
    rating: 4.4,
    releaseDate: "2026-02-14",
    status: "Running",
    views: 65000,
    isTrending: false,
    seasons: [
      {
        id: "6-s1",
        number: 1,
        title: "সিজন ১",
        episodes: [
          { id: "6-1-1", number: 1, title: "যাত্রা শুরু", duration: "48 min", thumbnail: thumb6, isPremium: false },
          { id: "6-1-2", number: 2, title: "নতুন পৃথিবী", duration: "52 min", thumbnail: thumb6, isPremium: true },
        ],
      },
    ],
  },
];
