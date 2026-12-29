import { getDb } from "@/db";
import { closeConfinement } from "@/server/services/confinement";
import { authed, intParam, readJson } from "@/server/http";

export const POST = authed<{ id: string }>(async (req, user, p) => closeConfinement(getDb(), user, intParam(p.id), await readJson(req)));
