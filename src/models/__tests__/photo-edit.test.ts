import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { clamp, coverScale, cropRectFor, exportImage, maxTranslate, rotateImage } from '@/models/photo-edit';

// The native image manipulator can't run under Jest; record the calls instead.
const mockCalls: string[] = [];
jest.mock('expo-image-manipulator', () => {
  const context = {
    rotate: (degrees: number) => {
      mockCalls.push(`rotate ${degrees}`);
      return context;
    },
    crop: (rect: { originX: number; originY: number; width: number; height: number }) => {
      mockCalls.push(`crop ${rect.originX},${rect.originY} ${rect.width}x${rect.height}`);
      return context;
    },
    renderAsync: async () => ({
      saveAsync: async (options: { compress: number; format: string }) => {
        mockCalls.push(`save ${options.format} ${options.compress}`);
        return { uri: 'file:///edited.jpg', width: 300, height: 200 };
      },
    }),
  };
  return {
    SaveFormat: { JPEG: 'jpeg' },
    ImageManipulator: {
      manipulate: (uri: string) => {
        mockCalls.push(`open ${uri}`);
        return context;
      },
    },
  };
});

// A wide 1000x500 photo shown in a 200x200 square crop frame.
const image = { width: 1000, height: 500 };
const frame = { width: 200, height: 200 };

describe('coverScale', () => {
  it('scales so the image just covers the frame', () => {
    // Height is the tight side: 200 / 500 = 0.4.
    expect(coverScale(image, frame)).toBeCloseTo(0.4);
    expect(coverScale({ width: 500, height: 1000 }, frame)).toBeCloseTo(0.4);
    expect(coverScale({ width: 100, height: 100 }, frame)).toBeCloseTo(2);
  });
});

describe('maxTranslate', () => {
  it('lets you drag only along the side that overflows the frame', () => {
    // At 0.4 the image is 400x200: 100pt of slack each side horizontally, none vertically.
    expect(maxTranslate(image, frame, 1)).toEqual({ x: 100, y: 0 });
  });

  it('allows more dragging when zoomed in', () => {
    // At 2x the image is 800x400.
    expect(maxTranslate(image, frame, 2)).toEqual({ x: 300, y: 100 });
  });
});

describe('clamp', () => {
  it('keeps a value inside the range', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-1, 0, 10)).toBe(0);
    expect(clamp(11, 0, 10)).toBe(10);
  });
});

describe('cropRectFor', () => {
  it('crops the centered square when nothing has moved', () => {
    expect(cropRectFor(image, frame, { scale: 1, translateX: 0, translateY: 0 })).toEqual({
      originX: 250,
      originY: 0,
      width: 500,
      height: 500,
    });
  });

  it('follows a drag: moving the photo right reveals its left edge', () => {
    expect(cropRectFor(image, frame, { scale: 1, translateX: 100, translateY: 0 }).originX).toBe(0);
    expect(cropRectFor(image, frame, { scale: 1, translateX: -100, translateY: 0 }).originX).toBe(500);
  });

  it('never crops outside the image, even if dragged too far', () => {
    const rect = cropRectFor(image, frame, { scale: 1, translateX: 999, translateY: -999 });
    expect(rect.originX).toBe(0);
    expect(rect.originY).toBe(0);
    expect(rect.originX + rect.width).toBeLessThanOrEqual(image.width);
    expect(rect.originY + rect.height).toBeLessThanOrEqual(image.height);
  });

  it('crops a smaller area around the same center when zoomed in', () => {
    expect(cropRectFor(image, frame, { scale: 2, translateX: 0, translateY: 0 })).toEqual({
      originX: 375,
      originY: 125,
      width: 250,
      height: 250,
    });
  });
});

describe('rotateImage / exportImage', () => {
  beforeEach(() => {
    mockCalls.length = 0;
  });

  it('rotates and saves at full quality so later edits stay sharp', async () => {
    const result = await rotateImage('file:///photo.jpg', 90);
    expect(mockCalls).toEqual(['open file:///photo.jpg', 'rotate 90', 'save jpeg 1']);
    expect(result).toEqual({ uri: 'file:///edited.jpg', width: 300, height: 200 });
  });

  it('applies the crop before saving at the requested quality', async () => {
    await exportImage('file:///photo.jpg', { originX: 10, originY: 20, width: 300, height: 200 }, 0.8);
    expect(mockCalls).toEqual(['open file:///photo.jpg', 'crop 10,20 300x200', 'save jpeg 0.8']);
  });

  it('skips cropping when there is no crop', async () => {
    await exportImage('file:///photo.jpg', null, 0.8);
    expect(mockCalls).toEqual(['open file:///photo.jpg', 'save jpeg 0.8']);
  });
});
