const { createClient } = require("@supabase/supabase-js");
const readline = require("node:readline/promises");
const { stdin, stdout } = require("node:process");

const PROJECT_REF = "hdwfrpfsiwjzqanpjchv";
const USER_ID = "b43f23c5-4f95-4d0a-acb4-49216ab69298";

async function main() {
  const supabaseUrl = process.env.SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!supabaseUrl || !secretKey) {
    throw new Error(
      "Set SUPABASE_URL and SUPABASE_SECRET_KEY in this terminal before running.",
    );
  }

  const parsedUrl = new URL(supabaseUrl);
  if (parsedUrl.hostname !== `${PROJECT_REF}.supabase.co`) {
    throw new Error(
      `This script only targets Supabase project ${PROJECT_REF}. Check SUPABASE_URL.`,
    );
  }

  const confirmation = readline.createInterface({ input: stdin, output: stdout });
  const answer = await confirmation.question(
    `Promote account ${USER_ID} to admin in CampusCare-Mobile? Type PROMOTE to continue: `,
  );
  confirmation.close();

  if (answer !== "PROMOTE") {
    console.log("No changes made.");
    return;
  }

  const supabase = createClient(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data, error: lookupError } =
    await supabase.auth.admin.getUserById(USER_ID);
  if (lookupError) throw lookupError;
  if (!data.user) throw new Error("Target account was not found.");

  if (data.user.app_metadata?.role === "admin") {
    console.log(`Account ${USER_ID} is already an admin.`);
    return;
  }

  const nextAppMetadata = {
    ...data.user.app_metadata,
    role: "admin",
  };

  const { data: updated, error: updateError } =
    await supabase.auth.admin.updateUserById(USER_ID, {
      app_metadata: nextAppMetadata,
    });
  if (updateError) throw updateError;

  if (updated.user.app_metadata?.role !== "admin") {
    throw new Error("Supabase did not confirm the admin role update.");
  }

  console.log(`Account ${USER_ID} is now an admin.`);
  console.log("Sign out and sign in again to refresh the account session.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Admin update failed.");
  process.exitCode = 1;
});
