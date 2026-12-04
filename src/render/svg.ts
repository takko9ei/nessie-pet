export const nessieSvg = `
<svg id="nessie" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 300"
     aria-label="Nessie，右键打开菜单" role="button" tabindex="0">
  <defs>
    <linearGradient id="plush" x1="0" y1="0" x2=".8" y2="1" gradientUnits="objectBoundingBox">
      <stop stop-color="#bde086"/>
      <stop offset=".5" stop-color="#93cc4e"/>
      <stop offset="1" stop-color="#6fae35"/>
    </linearGradient>
    <radialGradient id="skin" cx=".4" cy=".18" r=".9">
      <stop stop-color="#c6e898"/>
      <stop offset=".55" stop-color="#9ed260"/>
      <stop offset="1" stop-color="#7ab648"/>
    </radialGradient>
    <linearGradient id="cream" gradientUnits="userSpaceOnUse" x1="0" y1="30" x2="0" y2="294">
      <stop stop-color="#fffaf0"/>
      <stop offset=".65" stop-color="#f7f0de"/>
      <stop offset="1" stop-color="#eadfc2"/>
    </linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2=".45" y2="1">
      <stop stop-color="#fff0a5"/>
      <stop offset=".52" stop-color="#e4b33c"/>
      <stop offset="1" stop-color="#ba792a"/>
    </linearGradient>
    <path id="star-shape" d="M0 -9 Q1 -1 8 -1 Q1 2 0 8 Q-1 2 -8 -1 Q-1 -1 0 -9Z"/>
  </defs>

  <g id="flight">
  <g id="nessie-root">
    <!-- Rear tail fin, peeking from behind the body (plush silhouette) -->
    <path d="M108 250C80 254 54 268 38 288C62 294 90 286 106 270C112 262 114 254 108 250Z"
          fill="#6fae35" stroke="#527a33" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M96 262C80 268 66 276 56 284" fill="none" stroke="#527a33" stroke-opacity=".45"
          stroke-width="1.6" stroke-linecap="round"/>

    <!-- Long neck + head: one upright silhouette, cream front, bead eyes -->
    <g id="neck-head">
      <path data-pet-hit="" d="M170 8C199 8 212 28 211 54C210 70 207 81 204 92C207 134 212 178 218 226L122 226C128 178 133 134 136 92C133 81 130 70 129 54C128 28 141 8 170 8Z"
            fill="url(#skin)" stroke="#527a33" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M137 34C152 23 188 23 203 34" fill="none" stroke="#527a33" stroke-opacity=".45"
            stroke-width="1.6" stroke-linecap="round"/>
      <path d="M170 32C188 32 197 46 196 64C195 79 194 92 195 106C197 144 198 190 197 240L143 240C142 190 143 144 145 106C146 92 145 79 144 64C143 46 152 32 170 32Z"
            fill="url(#cream)"/>
      <path d="M147 120C146 165 146 205 147 236M193 120C194 165 194 205 193 236"
            fill="none" stroke="#c9bfa0" stroke-opacity=".55" stroke-width="1.3" stroke-dasharray="1.6 4.5" stroke-linecap="round"/>
      <g id="eye-l">
        <circle cx="136" cy="54" r="6.6" fill="#1d2416"/>
        <circle cx="133.8" cy="51.6" r="1.9" fill="#ffffff" opacity=".92"/>
      </g>
      <g id="eye-r">
        <circle cx="204" cy="54" r="6.6" fill="#1d2416"/>
        <circle cx="201.8" cy="51.6" r="1.9" fill="#ffffff" opacity=".92"/>
      </g>
      <path data-pet-hit="" data-head="" d="M129 54C128 28 141 8 170 8C199 8 212 28 211 54C210 70 207 81 204 92L136 92C133 81 130 70 129 54Z"
            fill="transparent"/>
    </g>

    <!-- Body: low, wide plush base -->
    <path data-pet-hit="" d="M170 192C122 192 86 222 81 254C77 279 97 294 130 294L210 294C243 294 263 279 259 254C254 222 218 192 170 192Z"
          fill="url(#plush)" stroke="#527a33" stroke-width="2.6"/>
    <path d="M96 232C104 214 124 202 142 198" fill="none" stroke="#d9efb2" stroke-opacity=".55"
          stroke-width="3" stroke-linecap="round"/>
    <path d="M124 206C103 220 92 242 90 264M216 206C237 220 248 242 250 264" fill="none" stroke="#527a33" stroke-opacity=".3" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M88 258C110 272 132 276 152 276" fill="none" stroke="#527a33" stroke-opacity=".4"
          stroke-width="1.5" stroke-dasharray="2 4" stroke-linecap="round"/>

    <!-- Belly: lower half of the cream front panel -->
    <g id="belly">
      <path d="M170 186C192 186 203 206 208 230C214 253 215 270 207 283C197 293 143 293 133 283C125 270 126 253 132 230C137 206 148 186 170 186Z"
            fill="url(#cream)"/>
      <path d="M143 234C136 254 136 270 141 282M197 234C204 254 204 270 199 282"
            fill="none" stroke="#c9bfa0" stroke-opacity=".65" stroke-width="1.4" stroke-dasharray="1.6 4.5" stroke-linecap="round"/>
    </g>

    <!-- Gold zipper pull peeking at the back of the neck base -->
    <g id="zipper">
      <g transform="rotate(-16 122 208)">
        <rect x="117" y="196" width="10" height="9" rx="2.6" fill="url(#gold)" stroke="#9a6e2b" stroke-width="1.3"/>
        <path d="M122 203A5 5 0 0 1 127 208L128 218Q128 222 123 222L120 222Q115 221 116 217L119 208Q120 203 122 203Z
                 M121 210Q118 211 119 215Q120 217 123 215Q125 211 121 210Z"
              fill="url(#gold)" fill-rule="evenodd" stroke="#9a6e2b" stroke-width="1.1"/>
      </g>
      <use id="zipper-glint" href="#star-shape" transform="translate(130 198) scale(.61)" fill="#fff8c8" opacity="0"/>
    </g>

    <g id="food" visibility="hidden" aria-hidden="true">
      <path d="M146 196l24 -8 24 8 5 34 -29 9 -29 -9z" fill="#f7e6b8" stroke="#94794f" stroke-width="2"/>
      <path d="M170 188l1 14 24 -6M156 210l28 -6m-27 12l28 -6" fill="none" stroke="#ba9d69" stroke-width="2"
            stroke-linecap="round"/>
      <path d="M138 226Q133 214 148 208Q162 205 162 215Q162 226 150 230Q141 233 138 226Z
               M202 226Q207 214 192 208Q178 205 178 215Q178 226 190 230Q199 233 202 226Z"
            fill="url(#skin)" stroke="#527a33" stroke-width="2.4"/>
    </g>

    <!-- Side flippers lying along the body -->
    <g id="foot-l">
      <path data-pet-hit="" d="M98 220C78 232 66 256 69 282C86 281 101 266 107 245C110 232 108 222 98 220Z"
            fill="url(#plush)" stroke="#527a33" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M94 232C84 244 78 258 77 272" fill="none" stroke="#527a33" stroke-opacity=".45"
            stroke-width="1.6" stroke-linecap="round"/>
    </g>
    <g id="foot-r">
      <path data-pet-hit="" d="M242 220C262 232 274 256 271 282C254 281 239 266 233 245C230 232 232 222 242 220Z"
            fill="url(#plush)" stroke="#527a33" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M246 232C256 244 262 258 263 272" fill="none" stroke="#527a33" stroke-opacity=".45"
            stroke-width="1.6" stroke-linecap="round"/>
    </g>
  </g>
  </g>

  <g id="fx" aria-hidden="true">
    <g id="stars" opacity="0" fill="#ffdf79" stroke="#b27732" stroke-width="1">
      <use href="#star-shape"/>
      <use href="#star-shape"/>
      <use href="#star-shape"/>
    </g>
    <g id="dreams" opacity="0" fill="#f9f1d4" stroke="#41674f" stroke-width="1"
       paint-order="stroke" font-family="system-ui, sans-serif" font-weight="700">
      <text font-size="14">z</text><text font-size="17">z</text><text font-size="22">Z</text>
    </g>
    <g id="crumbs" opacity="0" fill="#e9ca88" stroke="#ac8243" stroke-width="1">
      <circle r="3"/><circle r="2"/><circle r="2.6"/><circle r="1.9"/><circle r="2.4"/><circle r="2.8"/>
    </g>
    <g id="hearts" fill="#ea9b99" stroke="#b46665" stroke-width="1"/>
  </g>
</svg>`;
