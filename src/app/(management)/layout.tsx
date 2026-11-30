export default async function ManagementLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Individual pages perform authorization and preserve their destination when redirecting to sign in.
  return <>{children}</>;
}
