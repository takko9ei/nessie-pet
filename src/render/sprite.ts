import closed from "../assets/nessie-closed.png";
import open from "../assets/nessie-open.png";
import working from "../assets/working.webp";
import workingMask from "../assets/working-mask.png";
import { BASE_HEIGHT, BASE_WIDTH } from "../pet/geometry";

const star = '<use href="#star-shape"/>';
const crumb = (radius: number) => `<circle r="${radius}"/>`;

export const nessieSprite = `
<div id="flight">
  <div id="flip">
    <div id="squash">
      <img id="eyes-open" src="${open}" alt="" draggable="false">
      <img id="eyes-closed" src="${closed}" alt="" draggable="false">
      <svg id="food" viewBox="138 185 64 57" aria-hidden="true" hidden>
        <path d="M146 196l24 -8 24 8 5 34 -29 9 -29 -9z" fill="#f7e6b8" stroke="#94794f" stroke-width="2"/>
        <path d="M170 188l1 14 24 -6M156 210l28 -6m-27 12l28 -6" fill="none" stroke="#ba9d69" stroke-width="2"
              stroke-linecap="round"/>
      </svg>
      <svg id="fx" viewBox="0 0 ${BASE_WIDTH} ${BASE_HEIGHT}" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <path id="star-shape" d="M0 -9Q1 -1 8 -1Q1 2 0 8Q-1 2 -8 -1Q-1 -1 0 -9Z"/>
        </defs>
        <g id="head-fx">
          <g id="stars" opacity="0" fill="#ffdf79" stroke="#b27732" stroke-width="1">
            ${star.repeat(3)}
          </g>
          <g id="dreams" opacity="0" fill="#f9f1d4" stroke="#41674f" stroke-width="1"
             paint-order="stroke" font-family="system-ui, sans-serif" font-weight="700">
            <text font-size="14">z</text><text font-size="17">z</text><text font-size="22">Z</text>
          </g>
          <g id="hearts" fill="#ea9b99" stroke="#b46665" stroke-width="1"/>
        </g>
        <g id="crumbs" opacity="0" fill="#e9ca88" stroke="#ac8243" stroke-width="1">
          ${[3, 2, 2.6, 1.9, 2.4, 2.8].map(crumb).join("")}
        </g>
        <g id="zipper-glint" opacity="0" fill="#fff8c8">
          <use href="#star-shape" transform="scale(.61)"/>
        </g>
      </svg>
    </div>
    <img id="working" src="${working}" data-hit-mask="${workingMask}" alt="" hidden draggable="false">
  </div>
</div>`;
