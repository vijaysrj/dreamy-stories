// Shared by the client editor and the server renderer so stored JSON renders identically.
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import TextAlign from "@tiptap/extension-text-align";

export const baseExtensions = [
  StarterKit.configure({
    heading: { levels: [2, 3] },
    link: { openOnClick: false, autolink: true, HTMLAttributes: { rel: "noopener noreferrer nofollow", target: "_blank" } },
  }),
  Image.configure({ HTMLAttributes: { class: "story-image" } }),
  TextAlign.configure({ types: ["heading", "paragraph"] }),
];
