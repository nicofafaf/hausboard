import React from "react";
import type { BelagForm, DishLook, Garnitur, GarnishPosition, TellerForm } from "@/lib/packs/teller";

/**
 * Ein Gericht als SVG. Kein Bild, keine Datei, keine Schrift.
 *
 * Der Teller trägt die Form, der Belag die Küche, Sauce und Garnitur die
 * Farbe. Alles kommt aus `look`; dieselbe ID ergibt dieselbe Zeichnung.
 * Die IDs der Verläufe kommen aus dem Hash, damit Server und Browser
 * dieselbe Ausgabe erzeugen.
 */

interface Ctx {
  sauce: string;
  accent: string;
  garnish: Garnitur;
  garnishPosition: GarnishPosition;
  hash: number;
  uid: string;
}

function Plate({ form, ctx }: { form: TellerForm; ctx: Ctx }) {
  const { accent, uid } = ctx;
  const rim = `url(#${uid}-plate)`;
  if (form === "tief") {
    return (
      <g>
        <ellipse cx="100" cy="114" rx="84" ry="68" fill="#0b0d10" opacity="0.55" />
        <ellipse cx="100" cy="108" rx="82" ry="66" fill={rim} stroke={accent} strokeWidth="2" />
        <ellipse cx="100" cy="108" rx="70" ry="55" fill="#0b0d10" stroke={accent} strokeWidth="1" opacity="0.9" />
        <ellipse cx="100" cy="104" rx="64" ry="49" fill="#12161c" />
        <path d="M 36 108 Q 100 150 164 108" fill="none" stroke={accent} strokeWidth="1.2" opacity="0.5" />
      </g>
    );
  }
  if (form === "eckig") {
    return (
      <g>
        <rect x="22" y="58" width="156" height="112" rx="20" fill="#0b0d10" opacity="0.55" />
        <rect x="20" y="54" width="160" height="112" rx="20" fill={rim} stroke={accent} strokeWidth="2" />
        <rect x="30" y="64" width="140" height="92" rx="14" fill="#12161c" stroke={accent} strokeWidth="0.8" opacity="0.9" />
      </g>
    );
  }
  if (form === "brett") {
    return (
      <g>
        <rect x="14" y="62" width="172" height="100" rx="16" fill="#0b0d10" opacity="0.55" />
        <rect x="12" y="58" width="176" height="100" rx="16" fill="#0b0d10" stroke={accent} strokeWidth="2" />
        <path d="M 24 76 H 176 M 24 96 H 176 M 24 116 H 176 M 24 136 H 176" stroke="#c9a227" strokeWidth="1.4" opacity="0.8" />
        <rect x="22" y="68" width="156" height="80" rx="10" fill="#0b0d10" opacity="0.55" />
      </g>
    );
  }
  if (form === "schale") {
    return (
      <g>
        <ellipse cx="100" cy="114" rx="86" ry="64" fill="#0b0d10" opacity="0.55" />
        <ellipse cx="100" cy="106" rx="84" ry="62" fill={rim} stroke={accent} strokeWidth="2" />
        <ellipse cx="100" cy="104" rx="74" ry="52" fill="#0b0d10" />
        <path d="M 30 104 Q 100 156 170 104" fill="none" stroke={accent} strokeWidth="1.4" opacity="0.55" />
      </g>
    );
  }
  if (form === "pfanne") {
    return (
      <g>
        <rect x="154" y="104" width="42" height="12" rx="6" fill="#0b0d10" stroke={accent} strokeWidth="1.2" />
        <circle cx="100" cy="110" r="70" fill="#0b0d10" opacity="0.55" />
        <circle cx="100" cy="104" r="68" fill={rim} stroke={accent} strokeWidth="2" />
        <circle cx="100" cy="104" r="58" fill="#12161c" stroke={accent} strokeWidth="0.8" />
      </g>
    );
  }
  if (form === "glas") {
    return (
      <g>
        <path d="M 62 54 H 138 L 130 154 Q 128 166 116 166 H 84 Q 72 166 70 154 Z" fill={rim} stroke={accent} strokeWidth="2" />
        <path d="M 70 82 H 130 L 126 150 Q 125 158 116 158 H 84 Q 75 158 74 150 Z" fill="#12161c" opacity="0.9" />
        <ellipse cx="100" cy="54" rx="38" ry="8" fill="#0b0d10" stroke={accent} strokeWidth="1.2" />
      </g>
    );
  }
  if (form === "stein") {
    return (
      <g>
        <rect x="18" y="60" width="164" height="104" rx="18" fill="#0b0d10" opacity="0.55" />
        <rect x="16" y="56" width="168" height="104" rx="18" fill="#0b0d10" stroke={accent} strokeWidth="2" />
        <path d="M 30 74 Q 60 66 90 76 T 150 74 T 174 84" fill="none" stroke="#1e252e" strokeWidth="2" opacity="0.8" />
        <rect x="28" y="68" width="144" height="80" rx="12" fill="#0b0d10" opacity="0.7" />
      </g>
    );
  }
  return (
    <g>
      <ellipse cx="100" cy="116" rx="84" ry="66" fill="#0b0d10" opacity="0.55" />
      <ellipse cx="100" cy="108" rx="82" ry="64" fill={rim} stroke={accent} strokeWidth="2" />
      <ellipse cx="100" cy="108" rx="72" ry="54" fill="#12161c" stroke={accent} strokeWidth="0.8" />
      <ellipse cx="100" cy="104" rx="64" ry="46" fill="#0b0d10" opacity="0.9" />
    </g>
  );
}

function Noodles({ ctx }: { ctx: Ctx }) {
  const { sauce, accent, hash } = ctx;
  return (
    <g>
      <ellipse cx="100" cy="108" rx="62" ry="42" fill={sauce} opacity="0.85" />
      {Array.from({ length: 7 }, (_, index) => (
        <path
          key={index}
          d={`M ${38 + index * 3} ${92 + (index % 3) * 8} q 20 -14 40 0 t 40 0 t 40 0`}
          fill="none"
          stroke={index % 2 === 0 ? "#c9a227" : "#c9a227"}
          strokeWidth="5"
          strokeLinecap="round"
          opacity="0.95"
        />
      ))}
      <circle cx={78 + (hash % 9)} cy="96" r="5" fill="#c9a227" />
      <circle cx={118 - (hash % 7)} cy="112" r="4" fill="#9aa3ad" />
      
    </g>
  );
}

function Meat({ ctx, kind }: { ctx: Ctx; kind: string }) {
  const { sauce, accent, hash } = ctx;
  if (kind === "schnitzel") {
    return (
      <g>
        <ellipse cx="100" cy="108" rx="60" ry="40" fill={sauce} opacity="0.55" />
        <path d="M 48 104 Q 56 68 100 66 Q 146 64 154 100 Q 158 134 114 142 Q 66 148 48 118 Z" fill="#c9a227" stroke="#c9a227" strokeWidth="2" />
        {Array.from({ length: 12 }, (_, index) => (
          <circle key={index} cx={64 + ((index * 9) % 76)} cy={80 + ((index * 13) % 48)} r="1.7" fill="#c9a227" opacity="0.75" />
        ))}
        <path d="M 128 84 L 148 70 L 152 88 Z" fill="#c9a227" stroke="#c9a227" strokeWidth="1.2" />
      </g>
    );
  }
  if (kind === "steak") {
    return (
      <g>
        <ellipse cx="100" cy="108" rx="58" ry="38" fill={sauce} opacity="0.7" />
        <path d="M 52 104 Q 60 70 100 68 Q 144 66 152 100 Q 156 132 116 140 Q 70 146 52 118 Z" fill="#c9a227" stroke="#c9a227" strokeWidth="2" />
        <path d="M 62 96 Q 100 84 142 98 M 60 112 Q 100 100 146 114 M 66 128 Q 104 118 138 128" fill="none" stroke="#c9a227" strokeWidth="2.4" opacity="0.8" />
        <path d="M 70 86 Q 100 78 130 88" fill="none" stroke={accent} strokeWidth="1.4" opacity="0.6" />
      </g>
    );
  }
  if (kind === "braten") {
    return (
      <g>
        <ellipse cx="100" cy="108" rx="62" ry="42" fill={sauce} opacity="0.65" />
        <path d="M 46 106 Q 54 72 100 70 Q 148 68 156 102 Q 158 136 112 142 Q 62 146 46 118 Z" fill="#c9a227" stroke="#c9a227" strokeWidth="2" />
        {Array.from({ length: 4 }, (_, index) => (
          <path key={index} d={`M ${64 + index * 18} 82 Q ${70 + index * 18} 108 ${64 + index * 18} 134`} fill="none" stroke="#c9a227" strokeWidth="2" opacity="0.7" />
        ))}
        <path d="M 58 118 Q 100 132 142 118" fill="none" stroke={accent} strokeWidth="1.6" opacity="0.6" />
      </g>
    );
  }
  if (kind === "roulade") {
    return (
      <g>
        <ellipse cx="100" cy="108" rx="58" ry="38" fill={sauce} opacity="0.65" />
        {Array.from({ length: 3 }, (_, index) => (
          <g key={index} transform={`translate(${64 + index * 24} ${92 + (index % 2) * 14})`}>
            <rect x="-14" y="-12" width="28" height="24" rx="8" fill="#c9a227" stroke="#c9a227" strokeWidth="1.6" />
            <path d="M -10 -4 Q 0 4 10 -4" fill="none" stroke="#c9a227" strokeWidth="2" opacity="0.7" />
          </g>
        ))}
        <circle cx={80 + (hash % 20)} cy="124" r="4" fill="#9aa3ad" />
      </g>
    );
  }
  return (
    <g>
      <ellipse cx="100" cy="108" rx="58" ry="38" fill={sauce} opacity="0.65" />
      <path d="M 52 104 Q 60 70 100 68 Q 144 66 152 100 Q 156 132 116 140 Q 70 146 52 118 Z" fill="#c9a227" stroke="#c9a227" strokeWidth="2" />
      <path d="M 62 96 Q 100 84 142 98 M 60 112 Q 100 100 146 114" fill="none" stroke="#c9a227" strokeWidth="2" opacity="0.7" />
    </g>
  );
}

function Soup({ ctx, kind }: { ctx: Ctx; kind: string }) {
  const { sauce, accent, hash } = ctx;
  const bits = Array.from({ length: 9 }, (_, index) => {
    const angle = ((hash >>> (index * 3)) % 360) * (Math.PI / 180);
    const radius = 12 + ((hash >>> (index * 5)) % 38);
    return {
      x: 100 + Math.cos(angle) * radius,
      y: 104 + Math.sin(angle) * radius * 0.58,
      r: 2 + ((hash >>> (index * 7)) % 3),
    };
  });
  return (
    <g>
      <ellipse cx="100" cy="106" rx="66" ry="46" fill={sauce} />
      <ellipse cx="100" cy="102" rx="58" ry="38" fill={sauce} opacity="0.8" />
      {bits.map((bit, index) => (
        <circle
          key={index}
          cx={bit.x}
          cy={bit.y}
          r={bit.r}
          fill={index % 2 === 0 ? "#c9a227" : "#c9a227"}
          opacity="0.9"
        />
      ))}
      {kind === "ramen" ? (
        <g>
          <ellipse cx="100" cy="104" rx="26" ry="18" fill="#f2efe9" opacity="0.9" />
          <circle cx="100" cy="104" r="10" fill="#c9a227" />
          <rect x="72" y="92" width="18" height="22" rx="3" fill="#0b0d10" />
        </g>
      ) : null}
      {kind === "pho" ? (
        <g>
          
          <ellipse cx="82" cy="96" rx="8" ry="4" fill="#9aa3ad" transform="rotate(-20 82 96)" />
          <ellipse cx="120" cy="100" rx="8" ry="4" fill="#9aa3ad" transform="rotate(20 120 100)" />
        </g>
      ) : null}
      <path d="M 78 76 q 8 -14 0 -26 M 100 74 q 8 -16 0 -30 M 122 76 q 8 -14 0 -26" fill="none" stroke="#f2efe9" strokeWidth="2" opacity="0.28" strokeLinecap="round" />
    </g>
  );
}

function Stew({ ctx, kind }: { ctx: Ctx; kind: string }) {
  const { sauce, accent, hash } = ctx;
  const chunks = Array.from({ length: 9 }, (_, index) => {
    const angle = ((hash >>> (index * 3)) % 360) * (Math.PI / 180);
    const radius = 8 + ((hash >>> (index * 5)) % 42);
    return {
      x: 100 + Math.cos(angle) * radius - 5,
      y: 104 + Math.sin(angle) * radius * 0.58 - 4,
      w: 8 + ((hash >>> (index * 7)) % 6),
      h: 7 + ((hash >>> (index * 11)) % 5),
    };
  });
  return (
    <g>
      <ellipse cx="100" cy="106" rx="66" ry="46" fill={sauce} />
      {chunks.map((chunk, index) => (
        <rect
          key={index}
          x={chunk.x}
          y={chunk.y}
          width={chunk.w}
          height={chunk.h}
          rx="2"
          fill={index % 3 === 0 ? "#c9a227" : index % 3 === 1 ? "#c9a227" : "#9aa3ad"}
          opacity="0.95"
        />
      ))}
      {kind === "chili" ? (
        <g>
          <ellipse cx="82" cy="102" rx="7" ry="4" fill="#c9a227" />
          <ellipse cx="112" cy="112" rx="6" ry="3.4" fill="#c9a227" />
          <path d="M 118 88 L 126 80" stroke="#9aa3ad" strokeWidth="2" />
        </g>
      ) : null}
    </g>
  );
}

function Salad({ ctx }: { ctx: Ctx }) {
  const { accent, hash } = ctx;
  return (
    <g>
      <ellipse cx="100" cy="108" rx="64" ry="44" fill="#9aa3ad" opacity="0.8" />
      {Array.from({ length: 9 }, (_, index) => {
        const x = 62 + ((index * 15) % 76);
        const y = 86 + ((index * 11) % 40);
        return (
          <ellipse
            key={index}
            cx={x}
            cy={y}
            rx={14 + (index % 3) * 4}
            ry={7 + (index % 2) * 3}
            fill={index % 2 === 0 ? "#9aa3ad" : "#9aa3ad"}
            transform={`rotate(${(index * 37) % 360} ${x} ${y})`}
            opacity="0.95"
          />
        );
      })}
      <circle cx={82 + (hash % 12)} cy="98" r="6" fill="#c9a227" />
      <circle cx={118 - (hash % 10)} cy="112" r="5" fill="#c9a227" />
      
    </g>
  );
}

function Fish({ ctx, kind }: { ctx: Ctx; kind: string }) {
  const { sauce, accent, hash } = ctx;
  if (kind === "lachs") {
    return (
      <g>
        <ellipse cx="100" cy="108" rx="60" ry="40" fill={sauce} opacity="0.5" />
        <path d="M 52 108 Q 70 76 108 78 Q 144 80 152 104 Q 144 132 108 136 Q 70 138 52 108 Z" fill="#c9a227" stroke="#c9a227" strokeWidth="2" />
        {Array.from({ length: 4 }, (_, index) => (
          <path key={index} d={`M ${66 + index * 18} 86 Q ${74 + index * 18} 108 ${66 + index * 18} 130`} fill="none" stroke="#c9a227" strokeWidth="2" opacity="0.7" />
        ))}
        <path d="M 52 108 L 34 90 L 38 108 L 34 126 Z" fill="#c9a227" stroke="#c9a227" strokeWidth="2" />
      </g>
    );
  }
  return (
    <g>
      <ellipse cx="100" cy="108" rx="62" ry="40" fill={sauce} opacity="0.5" />
      <path d="M 48 108 Q 70 76 112 78 Q 146 80 154 104 Q 146 132 112 136 Q 72 138 48 108 Z" fill="#f2efe9" stroke="#c9a227" strokeWidth="2" />
      <path d="M 48 108 L 30 88 L 34 108 L 30 128 Z" fill="#f2efe9" stroke="#c9a227" strokeWidth="2" />
      <circle cx={132 - (hash % 6)} cy="100" r="3" fill="#0b0d10" />
      <path d="M 76 92 Q 100 104 76 124 M 96 90 Q 120 104 96 126" fill="none" stroke="#c9a227" strokeWidth="1.6" opacity="0.6" />
    </g>
  );
}

function Pizza({ ctx, kind }: { ctx: Ctx; kind: string }) {
  const { sauce, accent, hash } = ctx;
  if (kind === "calzone") {
    return (
      <g>
        <path d="M 44 118 Q 46 70 100 66 Q 154 70 156 118 Q 100 150 44 118 Z" fill="#c9a227" stroke="#c9a227" strokeWidth="2" />
        <path d="M 52 116 Q 100 140 148 116" fill="none" stroke="#c9a227" strokeWidth="2" opacity="0.7" />
        {Array.from({ length: 8 }, (_, index) => (
          <circle key={index} cx={62 + index * 11} cy={112 - (index % 2) * 4} r="2" fill="#c9a227" opacity="0.7" />
        ))}
        <ellipse cx="100" cy="96" rx="30" ry="14" fill={sauce} opacity="0.5" />
      </g>
    );
  }
  if (kind === "quiche") {
    return (
      <g>
        <circle cx="100" cy="106" r="58" fill="#c9a227" stroke="#c9a227" strokeWidth="3" />
        <circle cx="100" cy="106" r="48" fill={sauce} />
        <circle cx="100" cy="106" r="42" fill="#c9a227" opacity="0.6" />
        {Array.from({ length: 10 }, (_, index) => (
          <circle key={index} cx={76 + ((index * 13) % 48)} cy={84 + ((index * 17) % 44)} r="2.4" fill="#c9a227" opacity="0.8" />
        ))}
        <path d="M 100 48 V 164 M 42 106 H 158" stroke="#c9a227" strokeWidth="1" opacity="0.3" />
      </g>
    );
  }
  return (
    <g>
      <circle cx="100" cy="106" r="58" fill="#c9a227" stroke="#c9a227" strokeWidth="3" />
      <circle cx="100" cy="106" r="48" fill={sauce} />
      <circle cx="100" cy="106" r="42" fill="#c9a227" opacity="0.55" />
      {Array.from({ length: 8 }, (_, index) => (
        <circle
          key={index}
          cx={76 + ((index * 13) % 48)}
          cy={84 + ((index * 17) % 44)}
          r={4 + (index % 2) * 2}
          fill={index % 3 === 0 ? "#c9a227" : index % 3 === 1 ? "#9aa3ad" : "#f2efe9"}
          opacity="0.95"
        />
      ))}
      <path d="M 100 48 V 164 M 42 106 H 158 M 58 64 L 142 148 M 142 64 L 58 148" stroke="#c9a227" strokeWidth="1" opacity="0.35" />
      <circle cx={80 + (hash % 30)} cy="96" r="3" fill={accent} opacity="0.8" />
    </g>
  );
}

function Casserole({ ctx, kind }: { ctx: Ctx; kind: string }) {
  const { sauce, accent, hash } = ctx;
  if (kind === "lasagne") {
    return (
      <g>
        <rect x="44" y="72" width="112" height="72" rx="10" fill={sauce} stroke="#c9a227" strokeWidth="2" />
        {Array.from({ length: 4 }, (_, index) => (
          <rect key={index} x="48" y={78 + index * 16} width="104" height="10" rx="3" fill={index % 2 === 0 ? "#c9a227" : "#f2efe9"} opacity="0.9" />
        ))}
        <path d="M 48 76 Q 100 64 152 76" fill="none" stroke="#c9a227" strokeWidth="2" opacity="0.7" />
        <circle cx={82 + (hash % 20)} cy="88" r="4" fill="#9aa3ad" />
      </g>
    );
  }
  return (
    <g>
      <rect x="40" y="70" width="120" height="76" rx="12" fill={sauce} stroke="#c9a227" strokeWidth="2" />
      {Array.from({ length: 12 }, (_, index) => (
        <circle
          key={index}
          cx={52 + ((index * 11) % 96)}
          cy={80 + ((index * 13) % 56)}
          r={4 + (index % 3) * 2}
          fill={index % 3 === 0 ? "#c9a227" : index % 3 === 1 ? "#f2efe9" : "#c9a227"}
          opacity="0.9"
        />
      ))}
      <path d="M 44 78 Q 100 64 156 78" fill="none" stroke={accent} strokeWidth="2" opacity="0.6" />
    </g>
  );
}

function Curry({ ctx }: { ctx: Ctx }) {
  const { sauce, accent, hash } = ctx;
  return (
    <g>
      <ellipse cx="100" cy="106" rx="66" ry="46" fill={sauce} />
      <ellipse cx="100" cy="102" rx="56" ry="36" fill={sauce} opacity="0.8" />
      <ellipse cx="100" cy="104" rx="30" ry="20" fill="#f2efe9" opacity="0.9" />
      {Array.from({ length: 7 }, (_, index) => (
        <circle key={index} cx={70 + ((index * 13) % 60)} cy={88 + ((index * 9) % 30)} r="3" fill={index % 2 === 0 ? "#c9a227" : "#9aa3ad"} opacity="0.9" />
      ))}
      <circle cx={78 + (hash % 12)} cy="92" r="2.4" fill="#c9a227" />
      <circle cx={118 - (hash % 10)} cy="98" r="2" fill="#c9a227" />
    </g>
  );
}

function Rice({ ctx, kind }: { ctx: Ctx; kind: string }) {
  const { sauce, accent, hash } = ctx;
  return (
    <g>
      <ellipse cx="100" cy="108" rx="62" ry="42" fill={sauce} opacity="0.5" />
      <ellipse cx="100" cy="104" rx="48" ry="32" fill="#f2efe9" opacity="0.92" />
      {Array.from({ length: 18 }, (_, index) => (
        <ellipse
          key={index}
          cx={64 + ((index * 11) % 72)}
          cy={86 + ((index * 7) % 36)}
          rx="3.4"
          ry="1.6"
          fill={index % 3 === 0 ? "#f2efe9" : "#f2efe9"}
          transform={`rotate(${(index * 29) % 180} ${64 + ((index * 11) % 72)} ${86 + ((index * 7) % 36)})`}
        />
      ))}
      {kind === "paella" ? (
        <g>
          <circle cx="82" cy="98" r="5" fill="#c9a227" />
          <circle cx="116" cy="108" r="4" fill="#c9a227" />
          <path d="M 108 88 Q 118 82 124 90" fill="none" stroke="#9aa3ad" strokeWidth="2" />
        </g>
      ) : null}
      {kind === "risotto" ? (
        <path d="M 78 98 Q 92 90 104 100 T 126 108" fill="none" stroke={sauce} strokeWidth="6" strokeLinecap="round" opacity="0.35" />
      ) : null}
      <circle cx={80 + (hash % 30)} cy="94" r="3" fill="#9aa3ad" />
    </g>
  );
}

function Burger({ ctx }: { ctx: Ctx }) {
  const { sauce, accent, hash } = ctx;
  return (
    <g>
      <ellipse cx="100" cy="138" rx="52" ry="10" fill="#0b0d10" opacity="0.5" />
      <path d="M 54 92 Q 54 64 100 64 Q 146 64 146 92 Z" fill="#c9a227" stroke="#c9a227" strokeWidth="2" />
      <rect x="52" y="92" width="96" height="10" rx="5" fill="#9aa3ad" />
      <rect x="54" y="102" width="92" height="12" rx="5" fill="#c9a227" />
      <rect x="56" y="114" width="88" height="8" rx="4" fill="#c9a227" />
      <path d="M 54 122 H 146 Q 146 140 100 140 Q 54 140 54 122 Z" fill="#c9a227" stroke="#c9a227" strokeWidth="2" />
      <circle cx={82 + (hash % 20)} cy="86" r="2" fill="#f2efe9" opacity="0.8" />
      <path d="M 100 58 V 44" stroke={accent} strokeWidth="2" />
      <circle cx="100" cy="42" r="3" fill={accent} />
    </g>
  );
}

function Bread({ ctx, kind }: { ctx: Ctx; kind: string }) {
  const { sauce, accent, hash } = ctx;
  if (kind === "sandwich") {
    return (
      <g>
        <path d="M 48 78 L 152 78 L 146 96 L 54 96 Z" fill="#c9a227" stroke="#c9a227" strokeWidth="2" />
        <rect x="54" y="96" width="92" height="8" rx="4" fill="#9aa3ad" />
        <rect x="56" y="104" width="88" height="10" rx="4" fill="#c9a227" />
        <path d="M 54 114 L 146 114 L 152 132 L 48 132 Z" fill="#c9a227" stroke="#c9a227" strokeWidth="2" />
        <circle cx={82 + (hash % 20)} cy="88" r="2" fill="#f2efe9" opacity="0.8" />
      </g>
    );
  }
  return (
    <g>
      <ellipse cx="100" cy="108" rx="60" ry="40" fill={sauce} opacity="0.4" />
      {Array.from({ length: 3 }, (_, index) => (
        <g key={index} transform={`translate(${62 + index * 22} ${88 + (index % 2) * 14}) rotate(${index * 8 - 8})`}>
          <rect x="-18" y="-14" width="36" height="28" rx="8" fill="#c9a227" stroke="#c9a227" strokeWidth="2" />
          <path d="M -12 -6 Q 0 2 12 -6" fill="none" stroke="#c9a227" strokeWidth="1.4" opacity="0.7" />
          <circle cx="-6" cy="4" r="1.4" fill="#c9a227" />
          <circle cx="6" cy="6" r="1.4" fill="#c9a227" />
        </g>
      ))}
      
    </g>
  );
}

function Cake({ ctx, kind }: { ctx: Ctx; kind: string }) {
  const { sauce, accent, hash } = ctx;
  if (kind === "torte") {
    return (
      <g>
        <ellipse cx="100" cy="132" rx="56" ry="12" fill="#0b0d10" opacity="0.5" />
        <rect x="48" y="80" width="104" height="48" rx="10" fill={sauce} stroke="#c9a227" strokeWidth="2" />
        <rect x="48" y="96" width="104" height="8" fill="#f2efe9" opacity="0.8" />
        <rect x="48" y="112" width="104" height="8" fill="#f2efe9" opacity="0.8" />
        <path d="M 48 80 Q 100 64 152 80" fill="none" stroke="#c9a227" strokeWidth="3" />
        <circle cx={80 + (hash % 30)} cy="74" r="5" fill="#c9a227" />
      </g>
    );
  }
  return (
    <g>
      <path d="M 54 128 L 100 68 L 146 128 Z" fill={sauce} stroke="#c9a227" strokeWidth="2" />
      <path d="M 66 112 L 100 76 L 134 112" fill="none" stroke="#f2efe9" strokeWidth="4" opacity="0.8" />
      <path d="M 58 124 L 142 124" stroke="#c9a227" strokeWidth="3" />
      <circle cx={100 + (hash % 8)} cy="72" r="5" fill="#c9a227" />
    </g>
  );
}

function Dessert({ ctx, kind }: { ctx: Ctx; kind: string }) {
  const { sauce, accent, hash } = ctx;
  if (kind === "eis") {
    return (
      <g>
        <ellipse cx="100" cy="124" rx="46" ry="12" fill="#12161c" stroke={accent} strokeWidth="2" />
        <circle cx="82" cy="100" r="18" fill="#f2efe9" stroke="#f2efe9" strokeWidth="2" />
        <circle cx="112" cy="104" r="16" fill={sauce} stroke="#c9a227" strokeWidth="2" />
        <circle cx="98" cy="86" r="14" fill="#c9a227" stroke="#c9a227" strokeWidth="2" />
        
        <circle cx={96 + (hash % 8)} cy="78" r="3" fill="#c9a227" />
      </g>
    );
  }
  return (
    <g>
      <path d="M 68 76 H 132 L 126 146 Q 124 156 114 156 H 86 Q 76 156 74 146 Z" fill="#12161c" opacity="0.6" />
      <rect x="72" y="96" width="56" height="16" rx="6" fill={sauce} />
      <rect x="72" y="112" width="56" height="14" rx="6" fill="#f2efe9" opacity="0.85" />
      <rect x="72" y="126" width="56" height="14" rx="6" fill={sauce} opacity="0.8" />
      <circle cx={100 + (hash % 10)} cy="88" r="5" fill="#c9a227" />
      <path d="M 100 82 Q 108 74 114 80" fill="none" stroke="#9aa3ad" strokeWidth="2" />
      <path d="M 76 92 H 124" stroke={accent} strokeWidth="1.4" opacity="0.6" />
    </g>
  );
}

function Fruit({ ctx, kind }: { ctx: Ctx; kind: string }) {
  const { sauce, accent, hash } = ctx;
  if (kind === "beeren") {
    return (
      <g>
        <ellipse cx="100" cy="110" rx="58" ry="38" fill={sauce} opacity="0.35" />
        {Array.from({ length: 9 }, (_, index) => (
          <circle
            key={index}
            cx={66 + ((index * 13) % 68)}
            cy={88 + ((index * 11) % 36)}
            r={5 + (index % 3)}
            fill={index % 3 === 0 ? "#c9a227" : index % 3 === 1 ? "#c9a227" : "#9aa3ad"}
          />
        ))}
        <path d="M 100 82 Q 108 72 116 78" fill="none" stroke="#9aa3ad" strokeWidth="2" />
      </g>
    );
  }
  return (
    <g>
      <ellipse cx="100" cy="110" rx="58" ry="38" fill={sauce} opacity="0.3" />
      <circle cx="78" cy="98" r="16" fill="#c9a227" stroke="#c9a227" strokeWidth="2" />
      <circle cx="112" cy="104" r="14" fill="#c9a227" stroke="#c9a227" strokeWidth="2" />
      <circle cx="94" cy="82" r="10" fill="#9aa3ad" stroke="#9aa3ad" strokeWidth="2" />
      <path d="M 78 82 Q 82 74 88 80" fill="none" stroke="#9aa3ad" strokeWidth="2" />
      <circle cx={118 + (hash % 8)} cy="88" r="4" fill="#c9a227" />
    </g>
  );
}

function Vegetables({ ctx }: { ctx: Ctx }) {
  const { sauce, accent, hash } = ctx;
  return (
    <g>
      <ellipse cx="100" cy="108" rx="60" ry="40" fill={sauce} opacity="0.35" />
      <circle cx="76" cy="96" r="12" fill="#c9a227" stroke="#c9a227" strokeWidth="2" />
      <path d="M 108 84 Q 122 76 132 88 Q 124 102 108 100 Z" fill="#9aa3ad" stroke="#9aa3ad" strokeWidth="2" />
      <rect x="64" y="112" width="26" height="10" rx="5" fill="#c9a227" transform="rotate(-12 64 112)" />
      <rect x="104" y="112" width="24" height="9" rx="4" fill="#9aa3ad" transform="rotate(10 104 112)" />
      <circle cx={94 + (hash % 10)} cy="120" r="5" fill="#c9a227" />
      
    </g>
  );
}

function Grill({ ctx }: { ctx: Ctx }) {
  const { sauce, accent, hash } = ctx;
  return (
    <g>
      <ellipse cx="100" cy="108" rx="60" ry="40" fill={sauce} opacity="0.4" />
      {Array.from({ length: 2 }, (_, index) => (
        <g key={index} transform={`translate(${72 + index * 48} ${96 + (index % 2) * 18}) rotate(${index * 12 - 6})`}>
          <rect x="-6" y="-26" width="12" height="52" rx="6" fill="#c9a227" stroke="#c9a227" strokeWidth="2" />
          <rect x="-10" y="-18" width="20" height="10" rx="4" fill="#c9a227" />
          <rect x="-10" y="-2" width="20" height="10" rx="4" fill="#9aa3ad" />
          <rect x="-10" y="14" width="20" height="10" rx="4" fill="#c9a227" />
        </g>
      ))}
      <path d="M 62 84 L 138 84 M 62 100 L 138 100 M 62 116 L 138 116" stroke="#0b0d10" strokeWidth="2" opacity="0.35" />
      <circle cx={84 + (hash % 30)} cy="128" r="4" fill={accent} />
    </g>
  );
}

function Eggs({ ctx, kind }: { ctx: Ctx; kind: string }) {
  const { sauce, accent, hash } = ctx;
  if (kind === "omelett") {
    return (
      <g>
        <ellipse cx="100" cy="108" rx="58" ry="38" fill={sauce} opacity="0.4" />
        <path d="M 54 108 Q 54 78 100 76 Q 146 78 146 108 Q 146 134 100 136 Q 54 134 54 108 Z" fill="#c9a227" stroke="#c9a227" strokeWidth="2" />
        <path d="M 66 108 Q 100 92 134 108" fill="none" stroke="#c9a227" strokeWidth="2" opacity="0.6" />
        <circle cx={84 + (hash % 24)} cy="102" r="4" fill="#9aa3ad" />
      </g>
    );
  }
  return (
    <g>
      <ellipse cx="100" cy="108" rx="58" ry="38" fill={sauce} opacity="0.3" />
      <path d="M 62 104 Q 60 82 84 80 Q 108 78 112 98 Q 116 118 94 122 Q 66 126 62 104 Z" fill="#f2efe9" stroke="#f2efe9" strokeWidth="2" />
      <circle cx="88" cy="100" r="10" fill="#c9a227" stroke="#c9a227" strokeWidth="2" />
      <rect x="112" y="88" width="34" height="30" rx="6" fill="#c9a227" stroke="#c9a227" strokeWidth="2" />
      <path d="M 118 96 H 140 M 118 104 H 136" stroke="#c9a227" strokeWidth="1.4" opacity="0.7" />
      <circle cx={120 + (hash % 10)} cy="124" r="4" fill="#c9a227" />
    </g>
  );
}

function Dumplings({ ctx, kind }: { ctx: Ctx; kind: string }) {
  const { sauce, accent, hash } = ctx;
  if (kind === "gnocchi") {
    return (
      <g>
        <ellipse cx="100" cy="108" rx="58" ry="38" fill={sauce} opacity="0.6" />
        {Array.from({ length: 7 }, (_, index) => (
          <ellipse
            key={index}
            cx={68 + ((index * 13) % 64)}
            cy={90 + ((index * 11) % 32)}
            rx="10"
            ry="6"
            fill="#f2efe9"
            stroke="#c9a227"
            strokeWidth="1.2"
            transform={`rotate(${(index * 31) % 180} ${68 + ((index * 13) % 64)} ${90 + ((index * 11) % 32)})`}
          />
        ))}
        
      </g>
    );
  }
  return (
    <g>
      <ellipse cx="100" cy="108" rx="58" ry="38" fill={sauce} opacity="0.5" />
      {Array.from({ length: 3 }, (_, index) => (
        <circle key={index} cx={76 + index * 24} cy={96 + (index % 2) * 16} r="16" fill="#f2efe9" stroke="#c9a227" strokeWidth="2" />
      ))}
      <circle cx={84 + (hash % 30)} cy="88" r="4" fill="#9aa3ad" />
      
    </g>
  );
}

function Wrap({ ctx, kind }: { ctx: Ctx; kind: string }) {
  const { sauce, accent, hash } = ctx;
  if (kind === "taco") {
    return (
      <g>
        <path d="M 56 128 Q 56 76 100 70 Q 144 76 144 128 Z" fill="#c9a227" stroke="#c9a227" strokeWidth="2" />
        <path d="M 64 120 Q 100 96 136 120" fill="none" stroke="#9aa3ad" strokeWidth="6" opacity="0.8" />
        <path d="M 72 112 Q 100 92 128 112" fill="none" stroke="#c9a227" strokeWidth="4" opacity="0.8" />
        <circle cx={100 + (hash % 10)} cy="104" r="4" fill="#c9a227" />
      </g>
    );
  }
  return (
    <g>
      <ellipse cx="100" cy="108" rx="58" ry="38" fill={sauce} opacity="0.35" />
      {Array.from({ length: 3 }, (_, index) => (
        <g key={index} transform={`translate(${68 + index * 24} ${96 + (index % 2) * 14}) rotate(${index * 14 - 14})`}>
          <rect x="-12" y="-18" width="24" height="36" rx="10" fill="#f2efe9" stroke="#c9a227" strokeWidth="2" />
          <path d="M -8 -10 Q 0 -2 8 -10" fill="none" stroke="#9aa3ad" strokeWidth="3" />
          <path d="M -8 2 Q 0 10 8 2" fill="none" stroke="#c9a227" strokeWidth="3" />
        </g>
      ))}
      <circle cx={84 + (hash % 30)} cy="126" r="4" fill={accent} />
    </g>
  );
}

function Sushi({ ctx, kind }: { ctx: Ctx; kind: string }) {
  const { sauce, accent, hash } = ctx;
  if (kind === "poke") {
    return (
      <g>
        <ellipse cx="100" cy="108" rx="58" ry="38" fill={sauce} opacity="0.3" />
        <ellipse cx="100" cy="104" rx="44" ry="28" fill="#f2efe9" opacity="0.9" />
        {Array.from({ length: 9 }, (_, index) => {
          const x = 70 + ((index * 11) % 56);
          const y = 88 + ((index * 9) % 28);
          return (
            <rect
              key={index}
              x={x}
              y={y}
              width="10"
              height="10"
              rx="2"
              fill={index % 3 === 0 ? "#c9a227" : index % 3 === 1 ? "#9aa3ad" : "#c9a227"}
              transform={`rotate(${(index * 17) % 40 - 20} ${x + 5} ${y + 5})`}
            />
          );
        })}
        <circle cx={84 + (hash % 30)} cy="126" r="3" fill={accent} />
      </g>
    );
  }
  return (
    <g>
      <ellipse cx="100" cy="108" rx="58" ry="38" fill={sauce} opacity="0.3" />
      {Array.from({ length: 4 }, (_, index) => (
        <g key={index} transform={`translate(${66 + index * 22} ${94 + (index % 2) * 16})`}>
          <circle r="14" fill="#f2efe9" stroke="#f2efe9" strokeWidth="2" />
          <circle r="7" fill={index % 2 === 0 ? "#c9a227" : "#9aa3ad"} />
          <circle r="3" fill="#0b0d10" opacity="0.4" />
        </g>
      ))}
      <rect x="112" y="82" width="26" height="14" rx="7" fill="#f2efe9" stroke="#f2efe9" strokeWidth="2" />
      <rect x="114" y="84" width="22" height="6" rx="3" fill="#c9a227" />
      <circle cx={84 + (hash % 30)} cy="126" r="3" fill={accent} />
    </g>
  );
}

function Pancakes({ ctx }: { ctx: Ctx }) {
  const { sauce, accent, hash } = ctx;
  return (
    <g>
      <ellipse cx="100" cy="132" rx="54" ry="10" fill="#0b0d10" opacity="0.5" />
      {Array.from({ length: 3 }, (_, index) => (
        <ellipse key={index} cx="100" cy={116 - index * 12} rx="46" ry="14" fill="#c9a227" stroke="#c9a227" strokeWidth="2" />
      ))}
      <path d="M 62 92 Q 100 80 138 92" fill="none" stroke={sauce} strokeWidth="4" opacity="0.8" />
      <circle cx={100 + (hash % 10)} cy="78" r="5" fill="#c9a227" />
      <path d="M 100 74 Q 108 66 114 72" fill="none" stroke="#9aa3ad" strokeWidth="2" />
      
    </g>
  );
}

function Potatoes({ ctx }: { ctx: Ctx }) {
  const { sauce, accent, hash } = ctx;
  return (
    <g>
      <ellipse cx="100" cy="108" rx="58" ry="38" fill={sauce} opacity="0.4" />
      {Array.from({ length: 3 }, (_, index) => (
        <g key={index} transform={`translate(${74 + index * 22} ${96 + (index % 2) * 16}) rotate(${index * 18 - 18})`}>
          <ellipse rx="18" ry="12" fill="#f2efe9" stroke="#c9a227" strokeWidth="2" />
          <circle cx="-6" cy="-2" r="1.6" fill="#c9a227" />
          <circle cx="6" cy="3" r="1.4" fill="#c9a227" />
        </g>
      ))}
      <rect x="92" y="84" width="16" height="10" rx="3" fill="#c9a227" />
      <circle cx={84 + (hash % 30)} cy="126" r="4" fill="#9aa3ad" />
    </g>
  );
}

function Mushrooms({ ctx }: { ctx: Ctx }) {
  const { sauce, accent, hash } = ctx;
  return (
    <g>
      <ellipse cx="100" cy="108" rx="58" ry="38" fill={sauce} opacity="0.5" />
      {Array.from({ length: 3 }, (_, index) => (
        <g key={index} transform={`translate(${74 + index * 22} ${96 + (index % 2) * 14})`}>
          <path d="M -16 0 Q -16 -16 0 -16 Q 16 -16 16 0 Z" fill="#c9a227" stroke="#c9a227" strokeWidth="2" />
          <rect x="-5" y="0" width="10" height="16" rx="4" fill="#f2efe9" />
          <circle cx="-6" cy="-8" r="2" fill="#f2efe9" opacity="0.7" />
        </g>
      ))}
      
    </g>
  );
}

function Cheese({ ctx }: { ctx: Ctx }) {
  const { sauce, accent, hash } = ctx;
  return (
    <g>
      <ellipse cx="100" cy="108" rx="58" ry="38" fill={sauce} opacity="0.3" />
      <path d="M 58 124 L 100 68 L 142 124 Z" fill="#c9a227" stroke="#c9a227" strokeWidth="2" />
      <path d="M 58 124 L 100 68 L 100 124 Z" fill="#c9a227" opacity="0.5" />
      {Array.from({ length: 5 }, (_, index) => (
        <circle key={index} cx={78 + ((index * 13) % 44)} cy={104 + ((index * 7) % 16)} r={3 + (index % 2)} fill="#c9a227" opacity="0.8" />
      ))}
      <rect x="118" y="82" width="6" height="34" rx="3" fill="#f2efe9" transform="rotate(18 118 82)" />
      <circle cx={84 + (hash % 30)} cy="126" r="3" fill={accent} />
    </g>
  );
}

function Sausage({ ctx, kind }: { ctx: Ctx; kind: string }) {
  const { sauce, accent, hash } = ctx;
  if (kind === "currywurst") {
    return (
      <g>
        <ellipse cx="100" cy="108" rx="58" ry="38" fill={sauce} opacity="0.5" />
        {Array.from({ length: 6 }, (_, index) => (
          <rect key={index} x={68 + (index % 3) * 22} y={88 + Math.floor(index / 3) * 22} width="18" height="12" rx="5" fill="#c9a227" stroke="#c9a227" strokeWidth="1.6" transform={`rotate(${index * 12 - 12} ${68 + (index % 3) * 22} ${88 + Math.floor(index / 3) * 22})`} />
        ))}
        <path d="M 70 120 Q 100 132 130 120" fill="none" stroke="#c9a227" strokeWidth="3" opacity="0.8" />
        <circle cx={84 + (hash % 30)} cy="84" r="3" fill="#c9a227" />
      </g>
    );
  }
  return (
    <g>
      <ellipse cx="100" cy="108" rx="58" ry="38" fill={sauce} opacity="0.4" />
      {Array.from({ length: 2 }, (_, index) => (
        <g key={index} transform={`translate(${78 + index * 44} ${100 + (index % 2) * 12}) rotate(${index * 18 - 9})`}>
          <rect x="-26" y="-9" width="52" height="18" rx="9" fill="#c9a227" stroke="#c9a227" strokeWidth="2" />
          <path d="M -18 -4 H 18 M -18 4 H 18" stroke="#c9a227" strokeWidth="1.4" opacity="0.6" />
        </g>
      ))}
      
    </g>
  );
}

function Shells({ ctx, kind }: { ctx: Ctx; kind: string }) {
  const { sauce, accent, hash } = ctx;
  if (kind === "garnelen") {
    return (
      <g>
        <ellipse cx="100" cy="108" rx="58" ry="38" fill={sauce} opacity="0.5" />
        {Array.from({ length: 4 }, (_, index) => (
          <path
            key={index}
            d={`M ${70 + index * 18} ${104 + (index % 2) * 12} q 10 -18 22 -6 q 6 8 -4 14 q -10 6 -18 -8 Z`}
            fill="#c9a227"
            stroke="#c9a227"
            strokeWidth="1.6"
          />
        ))}
        <circle cx={84 + (hash % 30)} cy="88" r="3" fill="#c9a227" />
      </g>
    );
  }
  return (
    <g>
      <ellipse cx="100" cy="108" rx="58" ry="38" fill={sauce} opacity="0.5" />
      {Array.from({ length: 4 }, (_, index) => (
        <g key={index} transform={`translate(${72 + index * 18} ${100 + (index % 2) * 14}) rotate(${index * 20 - 20})`}>
          <path d="M -12 8 Q -12 -12 0 -12 Q 12 -12 12 8 Z" fill="#9aa3ad" stroke="#9aa3ad" strokeWidth="1.6" />
          <path d="M -8 6 Q 0 -6 8 6" fill="none" stroke="#f2efe9" strokeWidth="1.2" opacity="0.7" />
        </g>
      ))}
      <circle cx={84 + (hash % 30)} cy="88" r="3" fill={accent} />
    </g>
  );
}

function Vegan({ ctx }: { ctx: Ctx }) {
  const { sauce, accent, hash } = ctx;
  return (
    <g>
      <ellipse cx="100" cy="108" rx="62" ry="42" fill={sauce} opacity="0.35" />
      <ellipse cx="100" cy="104" rx="46" ry="30" fill="#f2efe9" opacity="0.85" />
      {Array.from({ length: 8 }, (_, index) => (
        <ellipse
          key={index}
          cx={68 + ((index * 13) % 64)}
          cy={88 + ((index * 9) % 32)}
          rx={7 + (index % 3) * 2}
          ry={4 + (index % 2) * 2}
          fill={index % 2 === 0 ? "#9aa3ad" : "#9aa3ad"}
          transform={`rotate(${(index * 41) % 180} ${68 + ((index * 13) % 64)} ${88 + ((index * 9) % 32)})`}
        />
      ))}
      <circle cx={84 + (hash % 30)} cy="112" r="4" fill="#c9a227" />
      
    </g>
  );
}

function Kids({ ctx }: { ctx: Ctx }) {
  const { sauce, accent, hash } = ctx;
  return (
    <g>
      <ellipse cx="100" cy="108" rx="58" ry="38" fill={sauce} opacity="0.3" />
      {Array.from({ length: 4 }, (_, index) => (
        <g key={index} transform={`translate(${70 + index * 20} ${94 + (index % 2) * 16})`}>
          <path d="M -12 8 Q -12 -8 0 -8 Q 12 -8 12 8 Z" fill="#c9a227" stroke="#c9a227" strokeWidth="1.6" />
          <circle cx="-4" cy="0" r="1.4" fill="#c9a227" />
          <circle cx="4" cy="2" r="1.4" fill="#c9a227" />
        </g>
      ))}
      {Array.from({ length: 5 }, (_, index) => (
        <rect key={index} x={72 + index * 10} y="118" width="6" height="18" rx="2" fill="#c9a227" stroke="#c9a227" strokeWidth="1" transform={`rotate(${index * 6 - 12} ${72 + index * 10} 118)`} />
      ))}
      <circle cx={84 + (hash % 30)} cy="86" r="3" fill={accent} />
    </g>
  );
}

function Food({ base, kind, ctx }: { base: BelagForm; kind: string; ctx: Ctx }) {
  switch (base) {
    case "nudeln":
      return <Noodles ctx={ctx} />;
    case "fleisch":
      return <Meat ctx={ctx} kind={kind} />;
    case "suppe":
      return <Soup ctx={ctx} kind={kind} />;
    case "eintopf":
      return <Stew ctx={ctx} kind={kind} />;
    case "salat":
      return <Salad ctx={ctx} />;
    case "fisch":
      return <Fish ctx={ctx} kind={kind} />;
    case "pizza":
      return <Pizza ctx={ctx} kind={kind} />;
    case "auflauf":
      return <Casserole ctx={ctx} kind={kind} />;
    case "curry":
      return <Curry ctx={ctx} />;
    case "reis":
      return <Rice ctx={ctx} kind={kind} />;
    case "burger":
      return <Burger ctx={ctx} />;
    case "brot":
      return <Bread ctx={ctx} kind={kind} />;
    case "kuchen":
      return <Cake ctx={ctx} kind={kind} />;
    case "dessert":
      return <Dessert ctx={ctx} kind={kind} />;
    case "obst":
      return <Fruit ctx={ctx} kind={kind} />;
    case "gemuese":
      return <Vegetables ctx={ctx} />;
    case "grill":
      return <Grill ctx={ctx} />;
    case "eier":
      return <Eggs ctx={ctx} kind={kind} />;
    case "kloesse":
      return <Dumplings ctx={ctx} kind={kind} />;
    case "wrap":
      return <Wrap ctx={ctx} kind={kind} />;
    case "sushi":
      return <Sushi ctx={ctx} kind={kind} />;
    case "pfannkuchen":
      return <Pancakes ctx={ctx} />;
    case "kartoffel":
      return <Potatoes ctx={ctx} />;
    case "pilz":
      return <Mushrooms ctx={ctx} />;
    case "kaese":
      return <Cheese ctx={ctx} />;
    case "wurst":
      return <Sausage ctx={ctx} kind={kind} />;
    case "muschel":
      return <Shells ctx={ctx} kind={kind} />;
    case "vegan":
      return <Vegan ctx={ctx} />;
    case "kind":
      return <Kids ctx={ctx} />;
    default:
      return <Noodles ctx={ctx} />;
  }
}

function Garnish({ kind, ctx }: { kind: Garnitur; ctx: Ctx }) {
  const { x, y, rotate } = ctx.garnishPosition;
  const wrap = (children: React.ReactNode) => (
    <g transform={`translate(${x} ${y}) rotate(${rotate})`}>{children}</g>
  );
  if (kind === "petersilie" || kind === "dill" || kind === "basilikum" || kind === "kresse") {
    return wrap(
      <g fill={kind === "dill" ? "#9aa3ad" : "#9aa3ad"}>
        <ellipse cx="-5" cy="0" rx="6" ry="3" transform="rotate(-30)" />
        <ellipse cx="5" cy="0" rx="6" ry="3" transform="rotate(30)" />
        <ellipse cx="0" cy="-5" rx="3" ry="6" />
      </g>,
    );
  }
  if (kind === "sesam") {
    return wrap(
      <g fill="#f2efe9">
        <ellipse cx="-5" cy="-2" rx="2.4" ry="1.2" transform="rotate(20)" />
        <ellipse cx="4" cy="2" rx="2.4" ry="1.2" transform="rotate(-15)" />
        <ellipse cx="0" cy="-6" rx="2.4" ry="1.2" transform="rotate(60)" />
      </g>,
    );
  }
  if (kind === "zitrone") {
    return wrap(
      <g>
        <path d="M -10 0 A 10 10 0 0 1 10 0 Z" fill="#c9a227" stroke="#c9a227" strokeWidth="1" />
        <path d="M -7 0 L 7 0" stroke="#f2efe9" strokeWidth="1" opacity="0.7" />
      </g>,
    );
  }
  if (kind === "chili") {
    return wrap(
      <g>
        <path d="M -8 4 Q 0 -10 10 -2 Q 4 8 -8 4 Z" fill="#c9a227" />
        <path d="M 8 -2 L 12 -8" stroke="#9aa3ad" strokeWidth="2" />
      </g>,
    );
  }
  if (kind === "beere") {
    return wrap(
      <g>
        <circle cx="-4" cy="0" r="4" fill="#c9a227" />
        <circle cx="4" cy="2" r="3.4" fill="#c9a227" />
        <circle cx="0" cy="-5" r="3" fill="#9aa3ad" />
      </g>,
    );
  }
  if (kind === "mandel") {
    return wrap(
      <g fill="#f2efe9">
        <ellipse cx="-5" cy="0" rx="4" ry="2.4" transform="rotate(-20)" />
        <ellipse cx="4" cy="2" rx="4" ry="2.4" transform="rotate(25)" />
      </g>,
    );
  }
  if (kind === "pfeffer") {
    return wrap(
      <g fill="#0b0d10">
        <circle cx="-5" cy="0" r="1.6" />
        <circle cx="2" cy="-3" r="1.4" />
        <circle cx="5" cy="3" r="1.8" />
        <circle cx="-1" cy="5" r="1.2" />
      </g>,
    );
  }
  if (kind === "kaese") {
    return wrap(
      <g>
        <path d="M -8 4 L 0 -8 L 8 4 Z" fill="#c9a227" stroke="#c9a227" strokeWidth="1" />
        <circle cx="0" cy="0" r="1.4" fill="#c9a227" />
      </g>,
    );
  }
  if (kind === "zwiebel") {
    return wrap(
      <g fill="none" stroke="#f2efe9" strokeWidth="1.6">
        <path d="M -7 2 Q 0 -8 7 2" />
        <path d="M -4 4 Q 0 -3 4 4" />
      </g>,
    );
  }
  return null;
}

export default function DishArt({
  look,
  className,
  title,
}: {
  look: DishLook;
  className?: string;
  title?: string;
}) {
  const { category, accent, garnishPosition, hash } = look;
  const uid = `dish-${hash.toString(36)}`;
  const ctx: Ctx = {
    sauce: category.sauce,
    accent,
    garnish: category.garnish,
    garnishPosition,
    hash,
    uid,
  };
  return (
    <svg
      className={className}
      viewBox="0 0 200 200"
      width="100%"
      height="100%"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <defs>
        <radialGradient id={`${uid}-glow`} cx="0.5" cy="0.45" r="0.55">
          <stop offset="0" stopColor={accent} stopOpacity="0.22" />
          <stop offset="1" stopColor={accent} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-plate`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0b0d10" />
          <stop offset="0.55" stopColor="#12161c" />
          <stop offset="1" stopColor="#0b0d10" />
        </linearGradient>
      </defs>
      <circle cx="100" cy="104" r="92" fill={`url(#${uid}-glow)`} />
      <Plate form={category.plate} ctx={ctx} />
      <Food base={category.base} kind={category.id} ctx={ctx} />
      <Garnish kind={category.garnish} ctx={ctx} />
    </svg>
  );
}
