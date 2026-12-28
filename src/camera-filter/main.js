// Live camera filter, a prototype. The camera picture goes from the <video> to the graphics card and
// onto the <canvas>; it is never stored, recorded or sent.
import { createPost } from "./post.js";
import { createPace, isLate } from "./pace.js";
import { FILTERS } from "./filters.js";

const $ = (id) => document.getElementById(id);
const video = $("feed"), canvas = $("view");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches; // film grain then stays in place
const hasFrameCallback = "requestVideoFrameCallback" in HTMLVideoElement.prototype;

let post = null, pace = null, stream = null, attempt = 0, facing = "environment", filter = FILTERS[1];
let raf = 0, waiting = 0, last = 0, rate = 30, gap = 0, fresh = false, missed = 0, presented = 0, seenTime = -1;
let count = { since: 0, drawn: 0, camera: 0 };

const PROBLEMS = {
  NotAllowedError: "The camera is blocked. Allow it for this site in your browser settings, then try again.",
  NotFoundError: "No camera was found on this device.",
  NotReadableError: "The camera is busy. Close other apps that use it, then try again.",
};

function resize() {
  if (!post) return;
  post.detail = pace.detail;
  post.resize(canvas.clientWidth || 1, canvas.clientHeight || 1, pace.ratio);
  if (stream) post.render(clock(), false); // resizing wipes the canvas
}
const clock = () => (still ? 0 : performance.now() / 1000);

// One call for each picture the camera delivers. `presentedFrames` also counts those we were too slow to see.
function onPicture(_now, info) {
  if (!stream) return;
  const news = presented ? Math.max(1, info.presentedFrames - presented) : 1;
  presented = info.presentedFrames;
  missed += news - 1; count.camera += news; fresh = true;
  waiting = video.requestVideoFrameCallback(onPicture);
}

function frame(now) {
  raf = requestAnimationFrame(frame);
  if (last) gap = Math.max(gap, (now - last) / 1000);
  last = now;
  if (!hasFrameCallback && video.currentTime !== seenTime) { seenTime = video.currentTime; count.camera++; fresh = true; }
  if (fresh) {
    post.render(clock());
    count.drawn++;
    if (pace.frame(isLate({ missed, gap, rate }))) resize();
    fresh = false; missed = 0; gap = 0;
  }
  if (now - count.since >= 1000) {
    if (count.since) showStats((now - count.since) / 1000);
    count = { since: now, drawn: 0, camera: 0 };
  }
}

function showStats(seconds) {
  $("s-drawn").textContent = `${Math.round(count.drawn / seconds)} fps`;
  $("s-camera").textContent = `${Math.round(count.camera / seconds)} fps, ${video.videoWidth}×${video.videoHeight}`;
  $("s-size").textContent = `${post.width}×${post.height}`;
  $("s-level").textContent = pace.steps ? `${pace.steps}×${pace.detail < 1 ? ", less glow" : ""}` : "no";
}

function play() {
  if (raf || !stream) return;
  last = gap = missed = presented = 0; count = { since: 0, drawn: 0, camera: 0 };
  pace.settle();
  raf = requestAnimationFrame(frame);
}
function pause() { cancelAnimationFrame(raf); raf = 0; }

function release() {
  pause();
  if (hasFrameCallback) video.cancelVideoFrameCallback(waiting); // or two of them count after a camera change
  stream?.getTracks().forEach((t) => t.stop());
  stream = null; video.srcObject = null;
}

function stop(message = "") {
  attempt++; // a start that is still waiting for permission is no longer wanted
  release();
  $("problem").textContent = message;
  $("intro").hidden = false; $("controls").hidden = $("stats").hidden = true;
  $("start").disabled = $("flip").disabled = false;
}

async function start() {
  const mine = ++attempt;
  release(); // most phones can only open one camera at a time
  $("start").disabled = $("flip").disabled = true; $("problem").textContent = "";
  let got = null;
  try {
    if (!navigator.mediaDevices?.getUserMedia) return stop("This browser gives no camera here. The page has to be opened over https.");
    try {
      if (!post) { pace = createPace(devicePixelRatio || 1); post = createPost(canvas, video); post.set(filter); new ResizeObserver(resize).observe(canvas); }
    } catch (error) { console.error(error); return stop("This browser can't run the filter: WebGL 2 is off or missing."); }
    got = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } });
    if (mine !== attempt) return got.getTracks().forEach((t) => t.stop());
    stream = got;
    const track = got.getVideoTracks()[0], set = track.getSettings();
    rate = set.frameRate || 30;
    post.mirror = (set.facingMode ?? "user") === "user"; // laptops name no direction, and theirs faces you
    track.addEventListener("ended", () => { if (stream === got) stop("The camera was turned off."); });
    video.srcObject = got;
    await video.play();
    if (mine !== attempt) return;
    $("intro").hidden = true; $("controls").hidden = $("stats").hidden = false;
    $("flip").disabled = false;
    if (hasFrameCallback) waiting = video.requestVideoFrameCallback(onPicture);
    if (!document.hidden) play();
  } catch (error) {
    if (mine !== attempt) return got?.getTracks().forEach((t) => t.stop());
    console.error(error);
    stop(PROBLEMS[error.name] ?? "The camera could not be started. Try again.");
  }
}

for (const f of FILTERS) {
  const b = document.createElement("button");
  b.type = "button"; b.textContent = f.label;
  b.setAttribute("aria-pressed", f === filter);
  b.addEventListener("click", () => {
    filter = f; post.set(f);
    if (stream) post.render(clock(), false);
    for (const other of $("filters").children) other.setAttribute("aria-pressed", other === b);
  });
  $("filters").append(b);
}
$("start").addEventListener("click", start);
$("stop").addEventListener("click", () => stop());
$("flip").addEventListener("click", () => { facing = facing === "user" ? "environment" : "user"; start(); });
document.addEventListener("visibilitychange", () => (document.hidden ? pause() : play()));
addEventListener("pagehide", () => stop()); // lets go of the camera, also when the page is kept for the back button
