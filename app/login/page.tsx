import Image from "next/image"
import { LoginForm } from "@/components/auth/LoginForm"

export default function LoginPage() {
  return (
    <div className="grid min-h-screen w-full xl:grid-cols-2">
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm animate-in fade-in slide-in-from-bottom-4 duration-700">
          <LoginForm />
        </div>
      </div>
      <div className="relative hidden xl:block">
        <Image
          src="/images/login-breakfast.jpg"
          alt="A table of fresh breakfast dishes"
          fill
          priority
          sizes="50vw"
          className="object-cover"
        />
      </div>
    </div>
  )
}