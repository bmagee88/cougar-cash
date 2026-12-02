import React from 'react';
import { act, render } from '@testing-library/react';
import FishingScene from '../scene/FishingScene';
import StaticDockBackdrop from '../scene/StaticDockBackdrop';
import { WORLD, worldAt } from '../engine/world';

declare const test: any, expect: any, jest: any;

test('changes the backdrop atomically and drops snapshots superseded while their images load', async () => {
  const pending: { src: string; onload?: () => void }[] = [];
  const images = jest.spyOn(window, 'Image').mockImplementation(() => {
    const image = { src: '' };
    pending.push(image);
    return image as HTMLImageElement;
  });
  const drawImage = jest.fn();
  const context = jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage, save: jest.fn(), restore: jest.fn(), beginPath: jest.fn(), moveTo: jest.fn(),
    lineTo: jest.fn(), closePath: jest.fn(), clip: jest.fn(),
  } as unknown as CanvasRenderingContext2D);
  const complete = async (requests: typeof pending) => {
    await act(async () => { requests.forEach(image => image.onload?.()); });
  };

  try {
    const props = { season: 'autumn', period: 'late-night', weather: 'sunny', aurora: false, meteors: false, sailorsDelight: false, lakeMist: false } as const;
    const view = render(<StaticDockBackdrop {...props} />);
    const canvas = view.container.querySelector('canvas')!;
    expect(canvas.hidden).toBe(true);
    await complete(pending.splice(0));
    expect(canvas.dataset.snapshot).toBe('autumn late-night sunny');
    expect(canvas.hidden).toBe(false);

    view.rerender(<StaticDockBackdrop {...props} weather="rain" aurora />);
    const stale = pending.splice(0);
    view.rerender(<StaticDockBackdrop {...props} weather="fog" meteors lakeMist />);
    expect(canvas.dataset.snapshot).toBe('autumn late-night sunny');
    drawImage.mockClear();
    await complete(pending.splice(0));
    expect(canvas.dataset.snapshot).toBe('autumn late-night fog meteors lake-mist');
    expect(drawImage.mock.calls.map(([image]) => image.src.split('/').slice(-2).join('/'))).toEqual([
      'seasons/autumn.webp', 'periods/late-night.webp', 'events/meteors.webp', 'weather/fog.webp', 'events/lake-mist.webp',
    ]);

    drawImage.mockClear();
    await complete(stale);
    expect(drawImage).not.toHaveBeenCalled();
    expect(canvas.dataset.snapshot).toBe('autumn late-night fog meteors lake-mist');
  } finally {
    images.mockRestore();
    context.mockRestore();
  }
});

test('static weather and lighting leave celestial movement, wildlife, and the shared garden active', () => {
  jest.useFakeTimers();
  jest.setSystemTime(WORLD.epoch);
  const bounds = { x: 0, y: 0, left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600 };
  const geometry = jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(bounds);
  try {
    const at = (hour: number) => worldAt(WORLD.epoch, { season: 'spring', hour, moonPhase: 'waning-half' });
    const props = { game: { phase: 'idle' as const }, location: 'dock', weather: 'sunny' as const, reducedMotion: false,
      cameraDrift: false, wildlifePreview: { treeBirds: 1, geese: 1, odonates: 1 }, butterflyPreview: 1, plantDayPreview: 16 };
    const view = render(<FishingScene {...props} world={at(10)} />);
    const scene = view.container.querySelector('.f-scene')!;
    const garden = scene.querySelector('[data-layer="shore-plants"]');
    const seasonArtwork = scene.querySelector('[data-layer="lake-background"]');
    const sun = view.getByTestId('fishing-sun');
    const moon = view.getByTestId('fishing-moon');
    const sunStart = sun.style.left;
    const treeVisit = scene.querySelector('[data-bird-visit]');
    const geese = scene.querySelector('[data-layer="geese"] img[src$=".gif"]');
    expect(garden).toBeTruthy();
    expect(treeVisit).toBeTruthy();
    expect(geese).toBeTruthy();
    expect(view.getAllByTestId('butterfly-visitor')).toHaveLength(2);
    expect(view.getAllByTestId('odonate-visitor')).toHaveLength(2);

    view.rerender(<FishingScene {...props} animationsOff world={at(11)} />);
    expect(scene.classList.contains('f-static-dock')).toBe(true);
    expect(scene.classList.contains('f-reduced-motion')).toBe(false);
    expect(scene.querySelector('canvas.f-static-dock-backdrop')).toBeTruthy();
    expect(scene.querySelector('[data-layer="lake-background"]')).not.toBe(seasonArtwork);
    expect(scene.querySelector('.f-weather, .f-cloud-system, .f-time-tint, .f-solar-glare')).toBeNull();
    expect(view.queryByTestId('fishing-moonlight')).toBeNull();
    expect(sun.style.opacity).toBe('1');
    expect(sun.style.left).not.toBe(sunStart);
    expect(sun.closest('.f-celestial-sky')?.getAttribute('style')).toContain('polygon(');
    expect(scene.querySelector('[data-layer="shore-plants"]')).toBe(garden);
    expect(scene.querySelector('[data-bird-visit]')).toBe(treeVisit);
    expect(scene.querySelector('[data-layer="geese"] img[src$=".gif"]')).toBe(geese);
    expect(view.getAllByTestId('butterfly-visitor')).toHaveLength(2);
    expect(view.getAllByTestId('odonate-visitor')).toHaveLength(2);

    view.rerender(<FishingScene {...props} animationsOff world={at(21)} />);
    const moonStart = moon.style.left;
    expect(moon.style.opacity).toBe('1');
    expect(moon.getAttribute('data-moon-phase')).toBe('waning-half');
    expect(scene.querySelector('[data-layer="lantern-insects"]')).toBeTruthy();
    view.rerender(<FishingScene {...props} animationsOff world={at(22)} />);
    expect(moon.style.left).not.toBe(moonStart);
  } finally {
    geometry.mockRestore();
    jest.useRealTimers();
  }
});
