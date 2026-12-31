// One player survives screen, stage and round changes. Files stay on this device.
const player = new Audio();
let tracks: File[] = [];
let index = 0,
  failures = 0,
  libraryEdited = false;
let level = Number(localStorage.getItem("pace-music-volume") ?? 45);
let battle = false;
let warning = "";

function status() {
  const out = document.getElementById("trackName");
  if (out)
    out.textContent =
      warning ||
      (tracks.length
        ? `${index + 1}/${tracks.length} · ${tracks[index].name}`
        : "Choose songs to loop across menus and matches.");
}
function resume() {
  if (player.src && player.paused && failures < tracks.length)
    void player.play().catch(() => {}); // Retry on a user gesture after autoplay denial.
}
let queue: number[] = [];
function cue(advance = false) {
  if (!advance || !queue.length) {
    queue = tracks.map((_, i) => i);
    for (let i = queue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [queue[i], queue[j]] = [queue[j], queue[i]];
    }
    const last = queue.length - 1;
    if (advance && last > 0 && queue[last] === index)
      [queue[0], queue[last]] = [queue[last], queue[0]];
  }
  player.pause();
  if (player.src) URL.revokeObjectURL(player.src);
  player.removeAttribute("src");
  index = queue.pop() ?? 0;
  if (tracks.length) {
    player.src = URL.createObjectURL(tracks[index]);
    resume();
  }
  status();
}
player.onplaying = () => {
  failures = 0;
};
player.onended = () => cue(true);
player.onerror = () => {
  if (!player.src) return;
  if (++failures < tracks.length) cue(true);
  else {
    warning = "These songs could not be played. Try MP3 or WAV.";
    status();
  }
};
window.addEventListener("pointerdown", resume);
window.addEventListener("keydown", resume);

export function musicVolume(inBattle: boolean) {
  battle = inBattle;
  const target = level * (inBattle ? 0.01 : 0.003);
  if (player.volume !== target) player.volume = target;
}
musicVolume(false);

const library = new Promise<IDBDatabase>((resolve, reject) => {
  const request = indexedDB.open("pace-playlist", 1);
  request.onupgradeneeded = () => request.result.createObjectStore("songs");
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
library
  .then((db) => {
    const request = db.transaction("songs").objectStore("songs").get("list");
    request.onsuccess = () => {
      if (!libraryEdited && request.result?.length) {
        tracks = request.result;
        cue();
      }
    };
  })
  .catch(() => {});
function replace(files: File[]) {
  libraryEdited = true;
  tracks = files;
  warning = "";
  failures = 0;
  cue();
  const failed = () => {
    warning = "Storage unavailable. Playlist changes last for this session.";
    status();
  };
  library
    .then((db) => {
      const transaction = db.transaction("songs", "readwrite");
      transaction.onabort = failed;
      transaction.objectStore("songs").put(files, "list");
    })
    .catch(failed);
}

export function musicSettings(modal: HTMLElement) {
  const panel = document.createElement("fieldset");
  panel.innerHTML = `<legend>Music · shuffled local playlist</legend>
    <label>Music volume<input type="range" min="0" max="100" value="${level}"></label>
    <small id="trackName" style="overflow-wrap:anywhere"></small>
    <input type="file" multiple accept="audio/*" hidden>
    <div class="row"><button type="button">Import songs</button><button type="button">Next</button><button type="button">Clear</button></div>`;
  modal.querySelector("fieldset")!.after(panel);
  const [volume, files] = panel.querySelectorAll("input");
  const [add, next, clear] = panel.querySelectorAll("button");
  volume.oninput = () => {
    level = +volume.value;
    musicVolume(battle);
    localStorage.setItem("pace-music-volume", String(level));
  };
  add.onclick = () => files.click();
  files.onchange = () => {
    if (files.files?.length) replace([...tracks, ...Array.from(files.files)]);
    files.value = "";
  };
  next.onclick = () => cue(true);
  clear.onclick = () => replace([]);
  status();
}
