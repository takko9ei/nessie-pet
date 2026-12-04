export const nessieSvg = `
<svg id="nessie" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 300"
     aria-label="Nessie，右键打开菜单" role="button" tabindex="0">
  <defs>
    <linearGradient id="plush" x1="0" y1="0" x2=".8" y2="1" gradientUnits="objectBoundingBox">
      <stop stop-color="#b3da97"/>
      <stop offset=".5" stop-color="#86bc72"/>
      <stop offset="1" stop-color="#619954"/>
    </linearGradient>
    <radialGradient id="skin" cx=".36" cy=".22" r=".85">
      <stop stop-color="#b8dda0"/>
      <stop offset=".53" stop-color="#91c67c"/>
      <stop offset="1" stop-color="#71a860"/>
    </radialGradient>
    <linearGradient id="cream" x1="0" y1="0" x2="0" y2="1">
      <stop stop-color="#fff8e8"/>
      <stop offset=".65" stop-color="#f6efdd"/>
      <stop offset="1" stop-color="#ded3ab"/>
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
    <path data-pet-hit="" d="M60 253C54 226 71 197 97 184C120 171 146 170 170 175C207 172 244 184 263 211C281 236 273 270 250 282C221 297 114 298 83 283C71 277 63 266 60 253Z"
          fill="url(#plush)" stroke="#4e7848" stroke-width="3"/>
    <path d="M73 239C80 215 100 201 121 197M78 251L80 256M85 263L88 266"
          fill="none" stroke="#d3e8b0" stroke-opacity=".59" stroke-width="3" stroke-linecap="round"/>
    <path d="M89 267C109 283 132 286 155 286" fill="none" stroke="#5e9855"
          stroke-width="1.5" stroke-dasharray="2 4" stroke-linecap="round"/>

    <g id="neck-head">
      <path data-pet-hit="" d="M157 226C180 207 193 165 181 134C168 124 161 110 164 91C168 68 186 52 209 50C234 47 253 65 262 89C276 87 289 96 289 111C289 129 269 142 249 140C253 167 249 204 235 225Q199 241 157 226Z"
            fill="url(#skin)" stroke="#4e7848" stroke-width="3" stroke-linejoin="round"/>
      <path d="M193 143C205 150 222 150 238 142C241 169 233 197 220 216Q204 224 180 220C195 196 200 165 193 143Z"
            fill="#d8dfad" opacity=".57"/>
      <path d="M172 97C174 81 191 64 208 62" fill="none" stroke="#dcf0b9"
            stroke-opacity=".68" stroke-width="3" stroke-linecap="round"/>
      <ellipse cx="192" cy="118" rx="12" ry="6" fill="#db9d90" opacity=".56"/>
      <ellipse cx="252" cy="115" rx="8" ry="4" fill="#db9d90" opacity=".53"/>
      <g id="eye-l">
        <ellipse cx="203" cy="98" rx="10.5" ry="13" fill="#263c29"/>
        <circle cx="206.6" cy="93.5" r="3.7" fill="#fffbee"/>
        <circle cx="200.5" cy="102" r="1.4" fill="#f5f6dc" opacity=".82"/>
      </g>
      <g id="eye-r">
        <ellipse cx="241" cy="94" rx="8.7" ry="11.5" fill="#263c29"/>
        <circle cx="244" cy="90" r="3.1" fill="#fffbee"/>
        <circle cx="239" cy="97.5" r="1.2" fill="#f5f6dc" opacity=".82"/>
      </g>
      <ellipse cx="268" cy="104" rx="2.3" ry="2.7" fill="#52754a" transform="rotate(-19 268 104)"/>
      <ellipse cx="278" cy="104" rx="1.8" ry="2.2" fill="#52754a"/>
      <path d="M231 119Q242 128 251 120" fill="none" stroke="#53754b" stroke-width="2.5" stroke-linecap="round"/>
      <path data-pet-hit="" data-head="" d="M181 134C168 124 161 110 164 91C168 68 186 52 209 50C234 47 253 65 262 89C276 87 289 96 289 111C289 129 269 142 249 140Q210 158 181 134Z"
            fill="transparent"/>
    </g>

    <g id="belly">
      <path d="M138 255C140 228 168 211 200 212C230 210 252 226 255 251C262 274 236 288 205 288C177 289 134 281 138 255Z"
            fill="url(#cream)" stroke="#c8c999" stroke-width="2"/>
      <path d="M150 257C153 234 176 221 199 221M175 278Q192 283 214 280"
            fill="none" stroke="#bdb588" stroke-opacity=".6" stroke-width="1.4" stroke-dasharray="1.6 4.5" stroke-linecap="round"/>
    </g>

    <g id="zipper">
      <path d="M214 188L211 219" fill="none" stroke="#827348" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M214 188L211 219" fill="none" stroke="#e4b33c" stroke-width="5" stroke-dasharray="1.3 2.7"/>
      <rect x="206.5" y="199" width="11" height="10" rx="3" fill="url(#gold)" stroke="#9a6e2b" stroke-width="1.4"/>
      <path d="M212 207A5 5 0 0 1 216 211L217 220Q217 224 212 224L209 224Q204 223 205 219L208 211Q209 207 212 207Z
               M211 214Q208 215 209 219Q210 221 213 219Q215 215 211 214Z"
            fill="url(#gold)" fill-rule="evenodd" stroke="#9a6e2b" stroke-width="1.1"/>
      <use id="zipper-glint" href="#star-shape" transform="translate(220 202) scale(.61)" fill="#fff8c8" opacity="0"/>
    </g>

    <g id="food" visibility="hidden" aria-hidden="true">
      <path d="M214 156l25 -7 14 9 8 29 -35 10z" fill="#f7e6b8" stroke="#94794f" stroke-width="2"/>
      <path d="M239 149l3 13 11 -4M227 169l17 -4m-15 11l17 -4" fill="none" stroke="#ba9d69" stroke-width="2"
            stroke-linecap="round"/>
      <path d="M204 191Q201 181 217 173Q233 170 234 179Q235 189 222 195Q210 201 204 191Z
               M249 177Q256 169 266 176Q274 182 266 192Q257 201 250 196Q244 191 249 177Z"
            fill="url(#skin)" stroke="#4e7848" stroke-width="2.6"/>
    </g>

    <g id="foot-l">
      <path data-pet-hit="" d="M100 279C102 267 118 263 133 265C148 266 160 274 160 284C161 294 150 298 133 298C115 298 97 294 100 279Z"
            fill="url(#skin)" stroke="#4e7848" stroke-width="2.7"/>
      <path d="M113 283Q116 277 121 276M125 289L127 285M136 290L138 286"
            fill="none" stroke="#5c8850" stroke-width="1.6" stroke-linecap="round"/>
    </g>
    <g id="foot-r">
      <path data-pet-hit="" d="M214 281C215 270 229 264 243 265C259 266 269 274 270 283C271 293 259 298 243 298C226 298 212 294 214 281Z"
            fill="url(#skin)" stroke="#4e7848" stroke-width="2.7"/>
      <path d="M226 282Q230 276 235 275M238 289L240 285M249 289L251 285"
            fill="none" stroke="#5c8850" stroke-width="1.6" stroke-linecap="round"/>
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
