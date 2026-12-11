import Link from "next/link";
import { PhilippineClock } from "./philippine-clock";
import { PublicMenu } from "./public-menu";
import { PublicSearch } from "./public-search";
import { publicBrand } from "@/constants/public-navigation";

export function PublicHeader() {
  const socials = [
    ["Facebook", publicBrand.facebook],
    ["YouTube", publicBrand.youtube],
    ["TikTok", publicBrand.tiktok],
  ];

  return (
    <header className="ig-header">
      <div className="ig-top">
        <div className="ig-container ig-top-inner">
          <PhilippineClock />
          <div className="ig-social">
            <span>Follow Us:</span>
            {socials
              .filter(([, url]) => url)
              .map(([name, url]) => (
                <a key={name} href={url} target="_blank" rel="noopener noreferrer">
                  {name}
                </a>
              ))}
          </div>
        </div>
      </div>

      <div className="ig-container ig-main-header">
        <Link href="/" className="ig-brand">
          <span className="ig-seal">
            {publicBrand.seal ? (
              // The seal URL is set in constants and may point to any host
              // (for example Supabase Storage), so a plain <img> is used.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={publicBrand.seal}
                alt="Barangay seal"
                width={48}
                height={48}
              />
            ) : (
              "BI"
            )}
          </span>
          <span>
            <strong>
              BARANGAY <em>IGDANLOG</em>
            </strong>
            {publicBrand.location && <small>{publicBrand.location}</small>}
          </span>
        </Link>

        <PublicMenu />
        <PublicSearch />
      </div>
    </header>
  );
}