import React from "react";
import { CrestLayer, CustomCrest } from "../game/types";

interface ClubCrestSvgProps {
  crest: CustomCrest;
  size?: number;
  className?: string;
}

function getShieldPath(variant: string): string {
  switch (variant) {
    case "diamond":
      return "M100 18 L174 72 L148 182 L100 206 L52 182 L26 72 Z";
    case "royal":
      return "M34 32 Q100 14 166 32 L168 118 Q168 176 100 208 Q32 176 32 118 Z";
    case "circle":
      return "M100 24 A84 84 0 1 0 100 192 A84 84 0 1 0 100 24 Z";
    default: // classic
      return "M32 30 L168 30 L166 116 C164 162 134 188 100 208 C66 188 36 162 34 116 Z";
  }
}

export function renderCrestLayerSvg(layer: CrestLayer, crest: CustomCrest, clipId: string): React.ReactNode {
  if (!layer.visible) return null;

  switch (layer.kind) {
    case "shield": {
      const path = getShieldPath(layer.variant);
      return (
        <g key={layer.id} data-layer={layer.label}>
          <path d={path} fill={layer.color} stroke={layer.secondaryColor || crest.accentColor} strokeWidth="7" strokeLinejoin="round" />
          <path d={path} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="2" transform="translate(100 112) scale(0.92) translate(-100 -112)" />
        </g>
      );
    }
    case "pattern": {
      return (
        <g key={layer.id} data-layer={layer.label} clipPath={`url(#${clipId})`}>
          {layer.variant === "stripes" && (
            <>
              <rect x="44" y="10" width="22" height="210" fill={layer.color} opacity="0.88" />
              <rect x="89" y="10" width="22" height="210" fill={layer.color} opacity="0.88" />
              <rect x="134" y="10" width="22" height="210" fill={layer.color} opacity="0.88" />
            </>
          )}
          {layer.variant === "half" && (
            <rect x="100" y="10" width="100" height="210" fill={layer.color} opacity="0.88" />
          )}
          {layer.variant === "chevron" && (
            <>
              <polygon points="10,70 100,130 190,70 190,104 100,164 10,104" fill={layer.color} opacity="0.9" />
              <polygon points="10,118 100,178 190,118 190,138 100,198 10,138" fill={layer.secondaryColor || crest.accentColor} opacity="0.5" />
            </>
          )}
          {layer.variant === "diagonal" && (
            <polygon points="20,185 145,10 195,10 70,210" fill={layer.color} opacity="0.88" />
          )}
        </g>
      );
    }
    case "motif": {
      return (
        <g key={layer.id} data-layer={layer.label}>
          {layer.variant === "ball" && (
            <g transform="translate(100 108)">
              <circle r="31" fill="#0B1117" stroke={layer.color} strokeWidth="3.5" />
              <polygon points="0,-13 12,-4 8,11 -8,11 -12,-4" fill={layer.color} />
              <line x1="0" y1="-13" x2="0" y2="-30" stroke={layer.color} strokeWidth="2.5" />
              <line x1="12" y1="-4" x2="28" y2="-9" stroke={layer.color} strokeWidth="2.5" />
              <line x1="8" y1="11" x2="18" y2="25" stroke={layer.color} strokeWidth="2.5" />
              <line x1="-8" y1="11" x2="-18" y2="25" stroke={layer.color} strokeWidth="2.5" />
              <line x1="-12" y1="-4" x2="-28" y2="-9" stroke={layer.color} strokeWidth="2.5" />
            </g>
          )}
          {layer.variant === "bolt" && (
            <polygon points="108,68 74,114 98,114 90,152 128,104 102,104" fill={layer.color} stroke="#0B1117" strokeWidth="3" strokeLinejoin="round" />
          )}
          {layer.variant === "wings" && (
            <g fill={layer.color} stroke="#0B1117" strokeWidth="2">
              <path d="M100 112 L52 80 L64 98 L46 98 L68 115 L52 122 L88 128 Z" />
              <path d="M100 112 L148 80 L136 98 L154 98 L132 115 L148 122 L112 128 Z" />
              <circle cx="100" cy="112" r="14" />
            </g>
          )}
          {layer.variant === "monogram" && (
            <text
              x="100"
              y="124"
              textAnchor="middle"
              fill={layer.color}
              fontSize="44"
              fontWeight="800"
              fontFamily="Barlow Condensed, sans-serif"
              letterSpacing="2"
              stroke="#060B10"
              strokeWidth="4"
              paintOrder="stroke"
            >
              {crest.shortCode.slice(0, 3).toUpperCase()}
            </text>
          )}
        </g>
      );
    }
    case "crown": {
      if (layer.variant === "none") return null;
      return (
        <g key={layer.id} data-layer={layer.label}>
          {layer.variant === "royal" ? (
            <path
              d="M66 30 L74 11 L89 23 L100 6 L111 23 L126 11 L134 30 Z"
              fill={layer.color}
              stroke="#060B10"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          ) : (
            <path
              d="M62 31 L100 8 L138 31 L126 31 L100 17 L74 31 Z"
              fill={layer.color}
              stroke="#060B10"
              strokeWidth="2"
            />
          )}
        </g>
      );
    }
    case "stars": {
      const count = layer.variant === "one" ? 1 : layer.variant === "two" ? 2 : 3;
      const positions =
        count === 1 ? [[100, 62]] : count === 2 ? [[82, 64], [118, 64]] : [[74, 67], [100, 58], [126, 67]];
      return (
        <g key={layer.id} data-layer={layer.label}>
          {positions.map(([cx, cy], idx) => (
            <polygon
              key={idx}
              points="0,-9 2.7,-2.8 9.2,-2.2 4.2,2.2 5.7,8.6 0,5.2 -5.7,8.6 -4.2,2.2 -9.2,-2.2 -2.7,-2.8"
              transform={`translate(${cx} ${cy})`}
              fill={layer.color}
            />
          ))}
        </g>
      );
    }
    case "banner": {
      return (
        <g key={layer.id} data-layer={layer.label}>
          <rect
            x="24"
            y="142"
            width="152"
            height="32"
            rx="5"
            fill={layer.color}
            stroke={layer.secondaryColor || crest.accentColor}
            strokeWidth="3"
          />
          <text
            x="100"
            y="164"
            textAnchor="middle"
            fill="#F8FAFC"
            fontSize="17"
            fontWeight="800"
            fontFamily="Barlow Condensed, sans-serif"
            letterSpacing="2.4"
          >
            {crest.teamName.slice(0, 12).toUpperCase()}
          </text>
        </g>
      );
    }
    default:
      return null;
  }
}

export const ClubCrestSvg: React.FC<ClubCrestSvgProps> = ({ crest, size = 48, className = "" }) => {
  const shieldLayer = crest.layers.find((l) => l.kind === "shield");
  const clipPathD = getShieldPath(shieldLayer?.variant ?? "classic");
  const clipId = `crest-clip-${crest.shortCode}-${size}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 220"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label={`Escudo de ${crest.teamName}`}
    >
      <defs>
        <clipPath id={clipId}>
          <path d={clipPathD} />
        </clipPath>
      </defs>
      {crest.layers.map((layer) => renderCrestLayerSvg(layer, crest, clipId))}
    </svg>
  );
};

export function buildCrestSvgString(crest: CustomCrest): string {
  const shieldLayer = crest.layers.find((l) => l.kind === "shield");
  const clipD = getShieldPath(shieldLayer?.variant ?? "classic");
  const escape = (s: string) =>
    s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch] || ch));

  const body = crest.layers
    .filter((l) => l.visible)
    .map((layer) => {
      if (layer.kind === "shield") {
        return `<g data-layer="${escape(layer.label)}"><path d="${clipD}" fill="${escape(layer.color)}" stroke="${escape(layer.secondaryColor || crest.accentColor)}" stroke-width="7" stroke-linejoin="round"/></g>`;
      }
      if (layer.kind === "pattern") {
        const inner =
          layer.variant === "stripes"
            ? `<rect x="44" y="10" width="22" height="210" fill="${escape(layer.color)}" opacity="0.88"/><rect x="89" y="10" width="22" height="210" fill="${escape(layer.color)}" opacity="0.88"/><rect x="134" y="10" width="22" height="210" fill="${escape(layer.color)}" opacity="0.88"/>`
            : layer.variant === "half"
            ? `<rect x="100" y="10" width="100" height="210" fill="${escape(layer.color)}" opacity="0.88"/>`
            : layer.variant === "chevron"
            ? `<polygon points="10,70 100,130 190,70 190,104 100,164 10,104" fill="${escape(layer.color)}" opacity="0.9"/>`
            : `<polygon points="20,185 145,10 195,10 70,210" fill="${escape(layer.color)}" opacity="0.88"/>`;
        return `<g data-layer="${escape(layer.label)}" clip-path="url(#shieldClip)">${inner}</g>`;
      }
      if (layer.kind === "motif") {
        const inner =
          layer.variant === "bolt"
            ? `<polygon points="108,68 74,114 98,114 90,152 128,104 102,104" fill="${escape(layer.color)}" stroke="#0B1117" stroke-width="3"/>`
            : layer.variant === "wings"
            ? `<path d="M100 112 L52 80 L64 98 L46 98 L68 115 L52 122 L88 128 Z M100 112 L148 80 L136 98 L154 98 L132 115 L148 122 L112 128 Z" fill="${escape(layer.color)}"/><circle cx="100" cy="112" r="14" fill="${escape(layer.color)}"/>`
            : layer.variant === "monogram"
            ? `<text x="100" y="124" text-anchor="middle" fill="${escape(layer.color)}" font-size="44" font-weight="800" font-family="Barlow Condensed, sans-serif">${escape(crest.shortCode.slice(0, 3).toUpperCase())}</text>`
            : `<circle cx="100" cy="108" r="31" fill="#0B1117" stroke="${escape(layer.color)}" stroke-width="3.5"/><polygon points="100,95 112,104 108,119 92,119 88,104" fill="${escape(layer.color)}"/>`;
        return `<g data-layer="${escape(layer.label)}">${inner}</g>`;
      }
      if (layer.kind === "crown" && layer.variant !== "none") {
        const d =
          layer.variant === "royal"
            ? "M66 30 L74 11 L89 23 L100 6 L111 23 L126 11 L134 30 Z"
            : "M62 31 L100 8 L138 31 L126 31 L100 17 L74 31 Z";
        return `<g data-layer="${escape(layer.label)}"><path d="${d}" fill="${escape(layer.color)}" stroke="#060B10" stroke-width="2.5"/></g>`;
      }
      if (layer.kind === "stars") {
        const count = layer.variant === "one" ? 1 : layer.variant === "two" ? 2 : 3;
        const pts = count === 1 ? [[100, 62]] : count === 2 ? [[82, 64], [118, 64]] : [[74, 67], [100, 58], [126, 67]];
        return `<g data-layer="${escape(layer.label)}">${pts
          .map(
            ([x, y]) =>
              `<polygon points="0,-9 2.7,-2.8 9.2,-2.2 4.2,2.2 5.7,8.6 0,5.2 -5.7,8.6 -4.2,2.2 -9.2,-2.2 -2.7,-2.8" transform="translate(${x} ${y})" fill="${escape(layer.color)}"/>`
          )
          .join("")}</g>`;
      }
      if (layer.kind === "banner") {
        return `<g data-layer="${escape(layer.label)}"><rect x="24" y="142" width="152" height="32" rx="5" fill="${escape(layer.color)}" stroke="${escape(layer.secondaryColor || crest.accentColor)}" stroke-width="3"/><text x="100" y="164" text-anchor="middle" fill="#F8FAFC" font-size="17" font-weight="800" font-family="Barlow Condensed, sans-serif" letter-spacing="2">${escape(crest.teamName.slice(0, 12).toUpperCase())}</text></g>`;
      }
      return "";
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 220" width="400" height="440"><defs><clipPath id="shieldClip"><path d="${clipD}"/></clipPath></defs>${body}</svg>`;
}
