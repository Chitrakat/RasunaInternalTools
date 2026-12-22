"use client";

import { useSyncExternalStore } from "react";

import type { FollowUp } from "./types";

const storageKey = "rasuna-operations-demo-followups";
const changeEvent = "rasuna-operations-demo-change";

let cachedRaw: string | null = null;
let cachedItems: FollowUp[] = [];

function getSnapshot() {
  const raw = window.localStorage.getItem(storageKey);
  if (raw === cachedRaw) return cachedItems;
  cachedRaw = raw;
  if (!raw) {
    cachedItems = [];
    return cachedItems;
  }
  try {
    const value = JSON.parse(raw);
    cachedItems = Array.isArray(value) ? value.filter(isFollowUp) : [];
  } catch {
    cachedItems = [];
  }
  return cachedItems;
}

function getServerSnapshot() {
  return cachedItems;
}

function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(changeEvent, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(changeEvent, listener);
  };
}

export function useDemoFollowUps() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function saveDemoFollowUp(followUp: FollowUp) {
  const items = [...getSnapshot(), followUp];
  window.localStorage.setItem(storageKey, JSON.stringify(items));
  cachedRaw = null;
  window.dispatchEvent(new Event(changeEvent));
}

export function updateDemoFollowUp(id: string, updates: Partial<FollowUp>) {
  const items = getSnapshot().map((item) => item.id === id ? { ...item, ...updates } : item);
  window.localStorage.setItem(storageKey, JSON.stringify(items));
  cachedRaw = null;
  window.dispatchEvent(new Event(changeEvent));
}

export function upsertDemoFollowUp(followUp: FollowUp) {
  const items = getSnapshot();
  const exists = items.some((item) => item.id === followUp.id);
  const next = exists
    ? items.map((item) => item.id === followUp.id ? followUp : item)
    : [...items, followUp];
  window.localStorage.setItem(storageKey, JSON.stringify(next));
  cachedRaw = null;
  window.dispatchEvent(new Event(changeEvent));
}

export function clearDemoFollowUps() {
  window.localStorage.removeItem(storageKey);
  cachedRaw = null;
  cachedItems = [];
  window.dispatchEvent(new Event(changeEvent));
}

function isFollowUp(value: unknown): value is FollowUp {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<FollowUp>;
  return typeof item.id === "string"
    && typeof item.subjectId === "string"
    && typeof item.note === "string"
    && typeof item.owner === "string"
    && (item.source === "demo" || item.source === "workbook");
}
