import React, { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setStatus("");
    setResetToken("");
    try {
      const res = await api.post(
        "/auth/forgot-password",
        { email },
        { auth: false },
      );
      setStatus(res.message || "If the email exists, a reset link was sent.");
      if (res.resetToken) setResetToken(res.resetToken); // dev-only convenience from backend
    } catch (err) {
      setStatus(err.message || "Request failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 px-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
        <h1 className="font-display font-semibold text-xl text-gray-900 mb-4">
          Forgot password
        </h1>
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-brand-500 text-white font-medium rounded-lg hover:bg-brand-600 disabled:opacity-50"
          >
            {loading ? "Sending…" : "Send reset link"}
          </button>
        </form>
        {status && <p className="mt-4 text-sm text-gray-700">{status}</p>}
        {resetToken && (
          <div className="mt-3 p-3 bg-gray-100 rounded-lg text-sm break-all">
            <p className="font-medium">Dev reset token:</p>
            <code>{resetToken}</code>
          </div>
        )}
        <p className="mt-4 text-sm text-gray-600">
          Back to{" "}
          <Link to="/login" className="text-brand-600 hover:underline">
            login
          </Link>
        </p>
      </div>
    </div>
  );
}
