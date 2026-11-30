export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Add the server-side Admin access check when authentication is implemented.
  return <>{children}</>;
}
