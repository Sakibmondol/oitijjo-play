export interface R2PartRange {
  partNumber: number;
  start: number;
  end: number;
}

export function getR2PartRanges(fileSize: number, partSize: number): R2PartRange[] {
  if (!Number.isSafeInteger(fileSize) || fileSize <= 0 || !Number.isSafeInteger(partSize) || partSize <= 0) return [];
  const ranges: R2PartRange[] = [];
  for (let start = 0, partNumber = 1; start < fileSize; start += partSize, partNumber += 1) {
    ranges.push({ partNumber, start, end: Math.min(start + partSize, fileSize) });
  }
  return ranges;
}

export function getR2UploadedBytes(parts: Array<{ size: number }>): number {
  return parts.reduce((total, part) => total + (Number.isSafeInteger(part.size) && part.size > 0 ? part.size : 0), 0);
}