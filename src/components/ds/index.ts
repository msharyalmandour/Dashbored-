/* نظام التصميم (المرحلة ٥، البرومبت v3 A7). كل شاشة جديدة تبنى من هنا بس، وبالتوكنز اللي في tokens.css (--ds-*).
   صفحة المراجعة الحية: /admin/design-system (للمشرف العام بس). */
export { default as Button } from "./Button";
export type { ButtonProps, ButtonVariant } from "./Button";
export { default as Card } from "./Card";
export { default as Sheet } from "./Sheet";
export { StageHeader, NextStepCard, Checklist, DueBadge, Readiness } from "./Stage";
export type { ChecklistItem, DueKind } from "./Stage";
export { default as RequirementCard } from "./RequirementCard";
export { weightText, initialsOf } from "./format";
export type { RequirementCardData } from "./RequirementCard";
export { EmptyState, Skeleton, Toast, Badge } from "./Feedback";
export { default as Tabs, MAX_TABS } from "./Tabs";
export type { TabItem } from "./Tabs";
export { default as AvatarStack } from "./AvatarStack";
export type { StackPerson } from "./AvatarStack";
export { default as WesyPanel } from "./WesyPanel";
export { default as Pool } from "./Pool";
export { default as Loader } from "../brand/BrandLoader";
export { default as Splash } from "../brand/BrandSplash";
