/** Consumer web: the same two spaces as the mobile app, under one sign-in. */
export default function AppLayout({ children }: LayoutProps<'/'>) {
  return (
    <div className="mx-auto flex min-h-screen max-w-xl flex-col gap-5 px-6 py-10">{children}</div>
  );
}
