// The menu's foot (#24): "Sign in" for a reader with no session, "Your account" for one with
// (leading to My services, where the account lives). Read from the session cookie's presence
// only, so no page waits on the API to draw its menu; a session that has ended shows as signed
// out on My services. Streams in after the rest of the frame.
import { cookies } from "next/headers";
import { Suspense } from "react";

import { ProfileEntry } from "@/components/shell/side-menu";
import { SESSION_COOKIE } from "@/lib/account-cookies";
import type { Place } from "@/lib/nav";

export function Profile({ current }: { current?: Place }) {
  return (
    <Suspense fallback={<ProfileEntry current={current} signedIn={false} />}>
      <SignedIn current={current} />
    </Suspense>
  );
}

async function SignedIn({ current }: { current?: Place }) {
  const signedIn = Boolean((await cookies()).get(SESSION_COOKIE)?.value);
  return <ProfileEntry current={current} signedIn={signedIn} />;
}
