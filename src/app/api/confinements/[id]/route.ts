import { getDb } from "@/db";
import { deleteConfinement } from "@/server/services/confinement";
import { authed, intParam } from "@/server/http";

export const DELETE = authed<{ id: string }>(async (_req, user, p) => deleteConfinement(getDb(), user, intParam(p.id)));
