export type Ceremony = { id: string; label: string; day: string };
export type Group = { id: string; name: string; timezone: string; max_members: number; invites_open: boolean };
export type Member = {
  user_id: string;
  display_name: string;
  department: string;
  ceremony_id: string;
  timezone: string;
  role: "owner" | "member";
  status: "pending" | "approved" | "removed";
  /** How much this person hears about: everything, new snaps plus things about them, or nothing. */
  notify: "all" | "mine" | "off";
};
export type Reply = { id: string; user_id: string; body: string; created_at: string };
export type Reaction = { user_id: string; emoji: string };
export type Kind = "photo" | "video";
export type Snap = {
  id: string;
  user_id: string;
  kind: Kind;
  media_key: string;
  thumb_key: string;
  caption: string;
  throwback: boolean;
  taken_on: string;
  created_at: string;
  reactions: Reaction[];
  replies: Reply[];
};
export type BucketItem = { id: string; user_id: string; title: string; done_snap_id: string | null; done_at: string | null };
export type Milestone = { id: string; user_id: string; title: string; day: string };
export type Capsule = {
  id: string;
  user_id: string;
  recipient_id: string;
  opens_on: string;
  is_open: boolean;
  body: string | null;
  media_kind: Kind | null;
  media_key: string | null;
};
/** A photo or video that is compressed and ready to upload. */
export type Prepared = { kind: Kind; media: Blob; thumb: Blob; takenOn: string };

export type Core = {
  group: Group;
  members: Member[];
  ceremonies: Ceremony[];
  bucket: BucketItem[];
  milestones: Milestone[];
  capsules: Capsule[];
  inviteToken: string | null;
};

/** Everything the screens need. One real version (Supabase), one for the demo. */
export interface Store {
  demo: boolean;
  userId: string;
  now(): Date;
  loadCore(): Promise<Core>;
  /** Newest first. */
  listSnaps(opts: { offset?: number; limit?: number; from?: string; to?: string }): Promise<Snap[]>;
  addSnap(p: Prepared, opts: { caption: string; throwback: boolean }): Promise<string>;
  deleteSnap(id: string): Promise<void>;
  react(snapId: string, emoji: string | null): Promise<void>;
  reply(snapId: string, body: string): Promise<void>;
  deleteReply(id: string): Promise<void>;
  addBucket(title: string): Promise<void>;
  finishBucket(id: string, snapId: string | null, done: boolean): Promise<void>;
  deleteBucket(id: string): Promise<void>;
  addMilestone(title: string, day: string): Promise<void>;
  deleteMilestone(id: string): Promise<void>;
  addCapsule(recipientId: string, body: string, p: Prepared | null): Promise<void>;
  deleteCapsule(id: string): Promise<void>;
  updateMe(v: Partial<Pick<Member, "display_name" | "department" | "ceremony_id" | "timezone" | "notify">>): Promise<void>;
  updateCeremony(id: string, day: string): Promise<void>;
  setMemberStatus(userId: string, status: "approved" | "removed"): Promise<void>;
  setInvitesOpen(open: boolean): Promise<void>;
  resetInvite(): Promise<void>;
  mediaUrl(key: string, fresh?: boolean): Promise<string>;
  savePush(sub: PushSubscriptionJSON): Promise<void>;
  /** Owner only: a one-time link that lets this person choose a new password. */
  resetLink(userId: string): Promise<string>;
  signOut(): Promise<void>;
}
