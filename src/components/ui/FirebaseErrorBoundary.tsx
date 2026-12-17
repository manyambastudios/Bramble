/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from './Primitives';

interface State {
  hasError: boolean;
  message: string;
}

export class FirebaseErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(readable);
      if (parsed?.error) {
        readable = `Sync error (${parsed.operationType || 'read'}): ${parsed.error}`;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: readable };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F4F1E8] text-[#242824] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#DCDDD3] rounded-[20px] p-6 space-y-4 text-center">
            <div className="w-12 h-12 rounded-[14px] bg-red-50 text-red-800 flex items-center justify-center mx-auto">
              <AlertCircle size={24} />
            </div>
            <h1 className="text-[18px] font-bold text-[#20392E]">Something went wrong</h1>
            <p className="text-[13px] text-[#536B5E] leading-relaxed">{this.state.message}</p>
            <Button
              variant="primary"
              className="w-full"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
            >
              <RefreshCw size={15} />
              <span>Reload Bramble</span>
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
