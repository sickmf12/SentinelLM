import React, { useState, useEffect } from 'react';
import { Lock, Key, AlertCircle, CheckCircle, Eye, EyeOff, X } from 'lucide-react';
import { verifyAdminToken, isManagementAuthenticated, clearManagementToken } from '../services/adminAuth';

interface AdminAuthModalProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export const AdminAuthModal: React.FC<AdminAuthModalProps> = ({ isOpen: controlledIsOpen, onClose: controlledOnClose }) => {
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const [tokenInput, setTokenInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const isModalOpen = controlledIsOpen !== undefined ? controlledIsOpen : internalIsOpen;

  const handleClose = () => {
    if (controlledOnClose) {
      controlledOnClose();
    } else {
      setInternalIsOpen(false);
    }
    setError(null);
    setSuccess(false);
    setTokenInput('');
  };

  useEffect(() => {
    const handleUnauthorized = () => {
      setInternalIsOpen(true);
      setError('Management authentication required for this administrative operation.');
    };

    const handleAuthorized = () => {
      setInternalIsOpen(false);
      setError(null);
    };

    window.addEventListener('sentinel-admin-unauthorized', handleUnauthorized);
    window.addEventListener('sentinel-admin-authorized', handleAuthorized);

    return () => {
      window.removeEventListener('sentinel-admin-unauthorized', handleUnauthorized);
      window.removeEventListener('sentinel-admin-authorized', handleAuthorized);
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenInput.trim()) {
      setError('Management key cannot be empty.');
      return;
    }

    setLoading(true);
    setError(null);

    const result = await verifyAdminToken(tokenInput.trim());
    setLoading(false);

    if (result.success) {
      setSuccess(true);
      setTimeout(() => {
        handleClose();
      }, 600);
    } else {
      setError(result.message || 'Authentication failed. Please check the management key.');
    }
  };

  if (!isModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-[#111928] border border-gray-700 w-full max-w-md rounded-xl shadow-2xl p-6 relative">
        <button
          onClick={handleClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-white transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">Management Authentication</h3>
            <p className="text-xs text-gray-400">Restricted administrative access control</p>
          </div>
        </div>

        <p className="text-xs text-gray-300 mb-4 leading-relaxed">
          Administrative endpoints, key management, credentials, and telemetry are isolated from inference keys. Enter your <code className="text-[#76B900] bg-black/40 px-1 py-0.5 rounded font-mono">SENTINEL_MANAGEMENT_KEY</code> to unlock management operations in this browser session.
        </p>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-950/40 border border-red-800/60 flex items-center space-x-2 text-xs text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mb-4 p-3 rounded-lg bg-emerald-950/40 border border-emerald-800/60 flex items-center space-x-2 text-xs text-emerald-300">
            <CheckCircle className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>Management session authenticated successfully!</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-400 mb-1">
              Management Key
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="sentinel_mgmt_..."
                className="w-full bg-[#0B101B] border border-gray-700 rounded-lg px-3 py-2.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#76B900] font-mono pr-10"
                autoFocus
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-2.5 text-gray-400 hover:text-white"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 text-xs text-gray-400 hover:text-white transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-[#76B900] hover:bg-[#88d400] text-black font-semibold text-xs flex items-center space-x-1.5 transition-colors shadow-lg shadow-[#76B900]/20 disabled:opacity-50"
            >
              <Key className="w-3.5 h-3.5" />
              <span>{loading ? 'Verifying...' : 'Authenticate'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
