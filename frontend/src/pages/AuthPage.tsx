import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, GraduationCap, KeyRound, Mail, ShieldCheck, UserPlus } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { apiRequest } from "@/lib/api";
import { DEFAULT_LANGUAGES } from "@/lib/languages";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";

type AuthMode = "login" | "register" | "forgot" | "reset";

export const AuthPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialMode = searchParams.get("mode") === "register" ? "register" : "login";
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [schoolName, setSchoolName] = useState("Primary Model School");
  const [preferredLanguage, setPreferredLanguage] = useState("te");
  const [role, setRole] = useState<"teacher" | "admin">("teacher");

  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      if (mode === "login") {
        await login(email, password);
        navigate("/dashboard");
      } else if (mode === "register") {
        await register({
          email,
          full_name: fullName,
          password,
          school_name: schoolName,
          preferred_language: preferredLanguage,
          role,
        });
        navigate("/dashboard");
      } else if (mode === "forgot") {
        const res = await apiRequest<{ message: string; dev_reset_token?: string; notice?: string }>(
          "/api/auth/forgot-password",
          {
            method: "POST",
            body: JSON.stringify({ email }),
          }
        );
        if (res.dev_reset_token) {
          setResetToken(res.dev_reset_token);
          setSuccess(`${res.message} Dev token auto-filled: ${res.dev_reset_token}`);
          setMode("reset");
        } else {
          setSuccess(res.message);
        }
      } else if (mode === "reset") {
        const res = await apiRequest<{ message: string }>("/api/auth/reset-password", {
          method: "POST",
          body: JSON.stringify({ email, reset_token: resetToken, new_password: newPassword }),
        });
        setSuccess(res.message);
        setMode("login");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  const fillDemoTeacher = () => {
    setMode("login");
    setEmail("teacher@vernacular.edu");
    setPassword("Teacher@123");
    setError(null);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50/70 via-slate-50 to-teal-50/60 flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-md space-y-5">
        <div className="flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
            <ArrowLeft className="h-4 w-4" /> Back to Home
          </Link>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-teal-500 text-white">
              <GraduationCap className="h-4 w-4" />
            </div>
            <span className="font-display font-bold text-slate-900">Vernacular</span>
          </div>
        </div>

        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="text-2xl font-display">
              {mode === "login" && "Teacher Sign In"}
              {mode === "register" && "Create Educator Account"}
              {mode === "forgot" && "Reset Your Password"}
              {mode === "reset" && "Set a New Password"}
            </CardTitle>
            <CardDescription>
              {mode === "login" && "Access your bilingual classrooms, translations, and evaluation tools."}
              {mode === "register" && "Start translating primary-school lessons into regional languages."}
              {mode === "forgot" && "Enter your registered email to request a password reset token."}
              {mode === "reset" && "Enter your reset token and choose a new password (min 8 characters)."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {error && <Alert variant="error">{error}</Alert>}
            {success && <Alert variant="success">{success}</Alert>}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "register" && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
                    <Input
                      required
                      minLength={2}
                      placeholder="e.g. Ananya Rao"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Role</label>
                      <Select value={role} onChange={(e) => setRole(e.target.value as "teacher" | "admin")}>
                        <option value="teacher">Teacher</option>
                        <option value="admin">School Admin</option>
                      </Select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Mother Tongue</label>
                      <Select value={preferredLanguage} onChange={(e) => setPreferredLanguage(e.target.value)}>
                        {DEFAULT_LANGUAGES.map((l) => (
                          <option key={l.code} value={l.code}>
                            {l.name}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">School Name</label>
                    <Input
                      required
                      value={schoolName}
                      onChange={(e) => setSchoolName(e.target.value)}
                      placeholder="Primary School Name"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Email Address</label>
                <Input
                  type="email"
                  required
                  placeholder="teacher@school.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              {(mode === "login" || mode === "register") && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
                  <Input
                    type="password"
                    required
                    minLength={mode === "register" ? 8 : 1}
                    placeholder={mode === "register" ? "Minimum 8 characters" : "Enter password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
              )}

              {mode === "reset" && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Reset Token</label>
                    <Input
                      required
                      value={resetToken}
                      onChange={(e) => setResetToken(e.target.value)}
                      placeholder="Paste reset token"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">New Password</label>
                    <Input
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                    />
                  </div>
                </>
              )}

              <Button type="submit" className="w-full" size="lg" disabled={loading}>
                {loading && "Please wait..."}
                {!loading && mode === "login" && (
                  <>
                    <ShieldCheck className="h-4 w-4" /> Sign In
                  </>
                )}
                {!loading && mode === "register" && (
                  <>
                    <UserPlus className="h-4 w-4" /> Create Account
                  </>
                )}
                {!loading && mode === "forgot" && (
                  <>
                    <Mail className="h-4 w-4" /> Request Reset Token
                  </>
                )}
                {!loading && mode === "reset" && (
                  <>
                    <KeyRound className="h-4 w-4" /> Update Password
                  </>
                )}
              </Button>
            </form>

            {mode === "login" && (
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-3 text-xs text-slate-700 flex items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-indigo-900">Starter Teacher Account</p>
                  <p>teacher@vernacular.edu / Teacher@123</p>
                </div>
                <Button size="sm" variant="outline" onClick={fillDemoTeacher}>
                  Use Demo Login
                </Button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 text-xs font-medium text-indigo-700">
              {mode !== "login" ? (
                <button type="button" onClick={() => setMode("login")} className="hover:underline">
                  Already have an account? Sign in
                </button>
              ) : (
                <button type="button" onClick={() => setMode("register")} className="hover:underline">
                  New educator? Create account
                </button>
              )}
              {mode === "login" && (
                <button type="button" onClick={() => setMode("forgot")} className="hover:underline">
                  Forgot password?
                </button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
