export function accountHead(title: string, description: string) {
  return { meta: [{ title: `${title} | Raey Tutors` }, { name: "description", content: description }, { property: "og:title", content: `${title} | Raey Tutors` }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex, nofollow" }] };
}
