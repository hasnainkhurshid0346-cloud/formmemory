import { FylloLogo } from '@/components/ui/FylloLogo';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-12 bg-gradient-to-b from-neutral-50 to-brand-50">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="flex justify-center mb-8">
          <div className="flex items-center gap-3">
            <FylloLogo size={44} />
            <div className="text-2xl font-bold text-neutral-900 tracking-tight">
              Fyllo
            </div>
          </div>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-neutral-150 p-8">
          {children}
        </div>

        {/* Footer */}
        <p className="text-center mt-6 text-xs text-neutral-400">
          Privacy-first intelligent form autofill
        </p>
      </div>
    </div>
  );
}