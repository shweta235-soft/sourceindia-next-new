/** Original Express mounts usersRoutes.js at both /users and /signup. */
import type {NextRequest} from 'next/server';
import {bulk182Users} from '@/lib/localBulk182Users';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export function GET(req:NextRequest):Promise<Response>{return bulk182Users(req,'server-side');}
