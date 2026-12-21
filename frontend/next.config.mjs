// Without this a hosted build would quietly call localhost and every sign-in would fail.
if (process.env.CI && !process.env.NEXT_PUBLIC_API_BASE_URL) {
  throw new Error("Set NEXT_PUBLIC_API_BASE_URL to the backend's address before building.");
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export", // plain files in out/
};

export default nextConfig;
