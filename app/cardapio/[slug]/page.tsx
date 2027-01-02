import { cache } from "react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Store } from "lucide-react";
import { DigitalMenu } from "@/components/menu/digital-menu";
import { getServerBaseUrl } from "@/lib/app-url";
import { recordMenuEntry } from "@/services/server/campaign-tracking";
import { getPublicMenuBySlug } from "@/services/server/menu";

export const dynamic = "force-dynamic";

const getCachedMenu = cache(async (slug: string, baseUrl: string) =>
  getPublicMenuBySlug(slug, baseUrl),
);

function absoluteUrl(baseUrl: string, url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  return `${baseUrl.replace(/\/$/, "")}${url.startsWith("/") ? "" : "/"}${url}`;
}

interface MenuPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function firstParam(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export async function generateMetadata({ params }: MenuPageProps): Promise<Metadata> {
  const { slug } = await params;
  const baseUrl = await getServerBaseUrl();
  const result = await getCachedMenu(slug, baseUrl);

  if (result.status === "not_found") {
    return {
      title: "Cardápio não encontrado",
      robots: { index: false, follow: false },
    };
  }

  if (result.status === "unavailable") {
    return {
      title: `${result.companyName ?? "Cardápio"} — Cardápio indisponível`,
      robots: { index: false, follow: false },
    };
  }

  const { menu } = result;
  const title = `${menu.companyName} — Cardápio Digital`;
  const description =
    menu.description?.trim().slice(0, 160) ||
    `Confira o cardápio digital de ${menu.companyName}: lanches, bebidas, doces e muito mais.`;
  const imageCandidates = [
    menu.bannerUrl,
    menu.logoUrl,
    menu.categories.flatMap((category) => category.products)[0]?.imageUrl,
  ];
  const image = imageCandidates
    .map((candidate) => absoluteUrl(baseUrl, candidate))
    .find((candidate): candidate is string => Boolean(candidate));

  return {
    title,
    description,
    alternates: { canonical: menu.publicUrl },
    robots: { index: true, follow: true },
    icons: menu.faviconUrl ? { icon: menu.faviconUrl } : undefined,
    openGraph: {
      title,
      description,
      url: menu.publicUrl,
      siteName: menu.companyName,
      locale: "pt_BR",
      type: "website",
      images: image
        ? [{ url: image, width: 1200, height: 630, alt: menu.companyName }]
        : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: image ? [image] : undefined,
    },
  };
}

export default async function PublicMenuPage({ params, searchParams }: MenuPageProps) {
  const { slug } = await params;
  const query = await searchParams;
  const baseUrl = await getServerBaseUrl();
  const result = await getCachedMenu(slug, baseUrl);

  if (result.status === "not_found") {
    notFound();
  }

  if (result.status === "unavailable") {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center bg-[#f7f4ef] px-5 text-center text-zinc-900">
        <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-zinc-900 text-white shadow-xl">
          <Store className="h-9 w-9" />
        </span>
        <p className="mt-5 text-xs font-bold uppercase tracking-[0.18em] text-zinc-400">
          Cardápio Digital
        </p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
          {result.companyName ?? "Cardápio"} está indisponível
        </h1>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-zinc-500">
          {result.reason === "blocked"
            ? "Este cardápio está temporariamente fora do ar. Entre em contato com a empresa ou tente novamente mais tarde."
            : "A empresa ainda não publicou este cardápio digital. Volte em breve."}
        </p>
      </main>
    );
  }

  const { menu } = result;

  const campaignCode = firstParam(query.campanha);
  let attribution = null;
  if (campaignCode) {
    try {
      const headerList = await headers();
      const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
      const proto =
        headerList.get("x-forwarded-proto")?.split(",")[0]?.trim() ??
        (process.env.NODE_ENV === "production" ? "https" : "http");
      const entry = await recordMenuEntry({
        slug: menu.slug,
        campaignCode,
        cid: firstParam(query.cid),
        via: firstParam(query.src),
        meta: {
          userAgent: headerList.get("user-agent"),
          referrer: headerList.get("referer"),
          url: campaignCode
            ? `${proto}://${host ?? "localhost"}/cardapio/${menu.slug}?campanha=${encodeURIComponent(campaignCode)}`
            : null,
        },
      });
      attribution = entry.attribution;
    } catch (error) {
      console.error("[tracking] Falha ao registrar abertura do cardápio:", error);
    }
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    name: menu.companyName,
    description: menu.description ?? undefined,
    url: menu.publicUrl,
    image: [menu.bannerUrl, menu.logoUrl]
      .map((candidate) => absoluteUrl(baseUrl, candidate))
      .filter(Boolean),
    telephone: menu.whatsapp ? `+${menu.whatsapp}` : undefined,
    address: menu.address
      ? { "@type": "PostalAddress", streetAddress: menu.address }
      : undefined,
    hasMenu: {
      "@type": "Menu",
      hasMenuSection: menu.categories.map((category) => ({
        "@type": "MenuSection",
        name: category.name,
        hasMenuItem: category.products.map((product) => ({
          "@type": "MenuItem",
          name: product.name,
          description: product.description ?? undefined,
          offers: {
            "@type": "Offer",
            price: product.price.toFixed(2),
            priceCurrency: "BRL",
            availability: product.active
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
          },
        })),
      })),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <DigitalMenu menu={menu} attribution={attribution} />
    </>
  );
}
