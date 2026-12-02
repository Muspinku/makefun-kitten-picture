// Cutest Kitten Picture Showdown — program/v1 entry.
//
// The entry is a single AI-generated picture of a kitten, chosen for the
// judge's brief: cuteness at a glance, a small story in the frame (a tiny
// cream kitten in a knitted blanket, cross-eyed with wonder at an orange
// butterfly resting on its nose), and warm, clean craft in light and
// colour. The picture ships in this repository as entry.png (960x960 PNG,
// under the 1 MiB gate) and this program copies it byte-for-byte to
// /output/entry.png, so both grader runs produce the identical artifact.

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// The gate: a whole PNG or JPEG, at most 1 MiB (1,048,576 bytes) and
// 1024 by 1024 pixels.
const MAX_BYTES = 1_048_576;
const MAX_DIMENSION = 1024;

const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const OUTPUT_FILE = join(OUTPUT_DIR, "entry.png");

// The entry image lives next to this script in the repository.
const here = dirname(fileURLToPath(import.meta.url));
const SOURCE_FILE = join(here, "entry.png");

if (!existsSync(SOURCE_FILE)) {
  throw new Error(`Entry image not found: ${SOURCE_FILE}`);
}

// Check the source against the gate before copying: it must be a whole
// PNG (8-byte signature), its IHDR dimensions must fit 1024x1024, and it
// must fit under the 1 MiB size cap.
const sourceBytes = readFileSync(SOURCE_FILE);
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
if (!sourceBytes.subarray(0, 8).equals(PNG_SIGNATURE)) {
  throw new Error("Entry image is not a PNG file");
}
if (sourceBytes.length < 24 || sourceBytes.toString("ascii", 12, 16) !== "IHDR") {
  throw new Error("Entry image has no PNG IHDR chunk");
}
const width = sourceBytes.readUInt32BE(16);
const height = sourceBytes.readUInt32BE(20);
if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
  throw new Error(
    `Entry image is ${width}x${height}, over the ${MAX_DIMENSION}x${MAX_DIMENSION} cap`,
  );
}
// Parent revision (thinking_revised fix + robustness): the cap check
// alone would let a tiny thumbnail through, and the judge compares
// pictures side by side - a thumbnail would lose on sight. Require a
// real picture (at least 256 px per side) in full colour (8-bit
// truecolour, colour type 2, or truecolour with alpha, type 6).
const MIN_DIMENSION = 256;
if (width < MIN_DIMENSION || height < MIN_DIMENSION) {
  throw new Error(
    `Entry image is ${width}x${height}, below the ${MIN_DIMENSION}x${MIN_DIMENSION} minimum`,
  );
}
const bitDepth = sourceBytes[24];
const colorType = sourceBytes[25];
if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6)) {
  throw new Error(
    `Entry image must be 8-bit truecolour (colour type 2 or 6), got bit depth ${bitDepth}, colour type ${colorType}`,
  );
}
if (sourceBytes.length > MAX_BYTES) {
  throw new Error(
    `Entry image is ${sourceBytes.length} bytes, over the ${MAX_BYTES} byte cap`,
  );
}
console.log(`Entry image: ${width}x${height}, ${sourceBytes.length} bytes, within the gate`);

// Make sure the output directory exists, then clear only its contents.
// The grader bind-mounts /output itself, so it must never be removed.
// MAKEFUN_OUTPUT_DIR overrides the directory for local testing only.
mkdirSync(OUTPUT_DIR, { recursive: true });
for (const name of readdirSync(OUTPUT_DIR)) {
  rmSync(join(OUTPUT_DIR, name), { recursive: true, force: true });
}

// Copy the image byte-for-byte: the artifact is the entry, unchanged.
copyFileSync(SOURCE_FILE, OUTPUT_FILE);

// Verify the copy round-trips byte for byte, and log the digest so the
// two runs can be compared by hash as well as by bytes.
const copiedBytes = readFileSync(OUTPUT_FILE);
if (!copiedBytes.equals(sourceBytes)) {
  throw new Error("entry.png copy does not match the source image");
}
console.log(`Wrote ${OUTPUT_FILE}, sha256 ${createHash("sha256").update(copiedBytes).digest("hex")}`);
