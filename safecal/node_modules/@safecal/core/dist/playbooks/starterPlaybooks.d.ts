import { type PlaybookTemplate } from '../schemas/domain.js';
export declare const STARTER_PLAYBOOKS: readonly PlaybookTemplate[];
export declare function getStarterPlaybookBySlug(slug: string): PlaybookTemplate | undefined;
