import Link from "next/link";

type Props = {
  basePath: string;
  q?: string;
  tag?: string;
  collection?: string;
  tags: string[];
  collections: string[];
};

function href(basePath: string, params: Record<string, string | undefined>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
  const s = sp.toString();
  return s ? `${basePath}?${s}` : basePath;
}

const chip = "rounded-full border px-3 py-1 text-sm transition whitespace-nowrap";
const on = "border-lilac/60 bg-lilac/15 text-moon";
const off = "border-white/10 text-moon/60 hover:border-white/30 hover:text-moon";

export default function Filters({ basePath, q, tag, collection, tags, collections }: Props) {
  return (
    <div className="space-y-4">
      <form action={basePath} className="relative">
        {tag && <input type="hidden" name="tag" value={tag} />}
        {collection && <input type="hidden" name="collection" value={collection} />}
        <input
          name="q"
          defaultValue={q}
          placeholder="Search stories…"
          aria-label="Search stories"
          className="w-full rounded-2xl border border-white/10 bg-white/5 px-5 py-3 text-moon placeholder:text-moon/30 outline-none backdrop-blur focus:border-lilac/60 focus:ring-2 focus:ring-lilac/30 transition"
        />
      </form>
      {(collections.length > 0 || tags.length > 0) && (
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          <Link href={href(basePath, { q })} className={`${chip} ${!tag && !collection ? on : off}`}>All</Link>
          {collections.map((c) => (
            <Link key={`c-${c}`} href={href(basePath, { q, collection: collection === c ? undefined : c })} className={`${chip} ${collection === c ? on : off}`}>
              ✦ {c}
            </Link>
          ))}
          {tags.map((t) => (
            <Link key={`t-${t}`} href={href(basePath, { q, tag: tag === t ? undefined : t })} className={`${chip} ${tag === t ? on : off}`}>
              #{t}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
