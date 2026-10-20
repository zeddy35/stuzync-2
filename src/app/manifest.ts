import type { MetadataRoute } from "next";

/** Ana ekrana ekle (PWA): telefonda uygulama gibi tam ekran açılır. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "StuZync",
    short_name: "StuZync",
    description:
      "Üniversite öğrencileri için ders grupları, topluluklar ve kampüs akışı.",
    start_url: "/feed",
    scope: "/",
    display: "standalone",
    background_color: "#f7f7f2",
    theme_color: "#0f766e",
    lang: "tr",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
