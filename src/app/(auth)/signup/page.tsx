import AuthForm from "../auth-form";

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ returnTo?: string }> }) {
  const { returnTo } = await searchParams;
  return <AuthForm mode="register" returnTo={returnTo} />;
}
