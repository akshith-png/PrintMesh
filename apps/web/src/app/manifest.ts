import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PrintMesh",
    short_name: "PrintMesh",
    description: "Upload, preview, and print at nearby print shops.",
    start_url: "/customer",
    display: "standalone",
    background_color: "#f6f8fc",
    theme_color: "#635bff",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
