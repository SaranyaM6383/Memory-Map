import {
  Calendar,
  Camera,
  FileText,
  FolderKanban,
  Mic,
  StickyNote,
  User,
  Video,
  LucideIcon,
} from 'lucide-react';
import { MemoryCategory } from '../types/memory';

export interface CategoryVisual {
  id: MemoryCategory;
  label: string;
  singular: string;
  color: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  glowShadow: string;
  icon: LucideIcon;
}

export const MEMORY_CATEGORIES: Record<MemoryCategory, CategoryVisual> = {
  photo: {
    id: 'photo',
    label: 'Photos',
    singular: 'Photo',
    color: '#38BDF8',
    bgClass: 'bg-sky-500/15',
    textClass: 'text-sky-300',
    borderClass: 'border-sky-400/35',
    glowShadow: '0 0 24px -4px rgba(56, 189, 248, 0.5)',
    icon: Camera,
  },
  video: {
    id: 'video',
    label: 'Videos',
    singular: 'Video',
    color: '#F472B6',
    bgClass: 'bg-pink-500/15',
    textClass: 'text-pink-300',
    borderClass: 'border-pink-400/35',
    glowShadow: '0 0 24px -4px rgba(244, 114, 182, 0.5)',
    icon: Video,
  },
  voice_note: {
    id: 'voice_note',
    label: 'Voice Notes',
    singular: 'Voice Note',
    color: '#A78BFA',
    bgClass: 'bg-violet-500/15',
    textClass: 'text-violet-300',
    borderClass: 'border-violet-400/35',
    glowShadow: '0 0 24px -4px rgba(167, 139, 250, 0.5)',
    icon: Mic,
  },
  document: {
    id: 'document',
    label: 'Documents',
    singular: 'Document',
    color: '#60A5FA',
    bgClass: 'bg-blue-500/15',
    textClass: 'text-blue-300',
    borderClass: 'border-blue-400/35',
    glowShadow: '0 0 24px -4px rgba(96, 165, 250, 0.5)',
    icon: FileText,
  },
  event: {
    id: 'event',
    label: 'Events',
    singular: 'Event',
    color: '#FBBF24',
    bgClass: 'bg-amber-500/15',
    textClass: 'text-amber-300',
    borderClass: 'border-amber-400/35',
    glowShadow: '0 0 24px -4px rgba(251, 191, 36, 0.5)',
    icon: Calendar,
  },
  personal_note: {
    id: 'personal_note',
    label: 'Personal Notes',
    singular: 'Personal Note',
    color: '#C4B5FD',
    bgClass: 'bg-purple-400/15',
    textClass: 'text-[#C4B5FD]',
    borderClass: 'border-purple-300/35',
    glowShadow: '0 0 24px -4px rgba(196, 181, 253, 0.45)',
    icon: StickyNote,
  },
  project: {
    id: 'project',
    label: 'Projects',
    singular: 'Project',
    color: '#34D399',
    bgClass: 'bg-emerald-500/15',
    textClass: 'text-emerald-300',
    borderClass: 'border-emerald-400/35',
    glowShadow: '0 0 24px -4px rgba(52, 211, 153, 0.5)',
    icon: FolderKanban,
  },
  person: {
    id: 'person',
    label: 'People',
    singular: 'Person',
    color: '#FB7185',
    bgClass: 'bg-rose-500/15',
    textClass: 'text-rose-300',
    borderClass: 'border-rose-400/35',
    glowShadow: '0 0 24px -4px rgba(251, 113, 133, 0.5)',
    icon: User,
  },
};

export const CATEGORY_LIST = Object.values(MEMORY_CATEGORIES);

export function formatMemoryDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return iso;
  }
}
