// Phones and tablets play the light version in engine/, a PC the heavy one in engine/pc/. The two must
// stay apart: the heavy one has crashed a phone. ?device=phone or ?device=pc in the address picks one for testing.
export function isPhone(nav, coarse, asked) {
  if (asked === "phone" || asked === "pc") return asked === "phone";
  const name = nav.userAgent || "";
  return coarse // touch comes first, also when the browser asks for the desktop page
    || nav.userAgentData?.mobile === true
    || /Android|iPhone|iPad|iPod|Mobile/i.test(name)
    || (/Macintosh/.test(name) && nav.maxTouchPoints > 1); // an iPad says it is a Mac
}

export const loadEngine = () => isPhone(navigator, matchMedia("(pointer: coarse)").matches, new URLSearchParams(window.location.search).get("device"))
  ? import("./engine/index.js") : import("./engine/pc/index.js");
