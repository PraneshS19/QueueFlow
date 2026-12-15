import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema } from '@queueflow/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, LockKeyhole, ShieldCheck } from 'lucide-react';
import { api, isDemo } from '@/services/api';
import { useUser } from '@/app/providers/data';
import { Button } from '@/components/ui/button';
import { ErrorMessage } from '@/components/feedback';
export function LoginPage() {
  const navigate = useNavigate();
  const client = useQueryClient();
  const [params] = useSearchParams();
  const { data: user } = useUser();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<{ email: string; password: string }>({ resolver: zodResolver(loginSchema) });
  const mutation = useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) =>
      api.login(email, password),
    onSuccess: async (user) => {
      client.setQueryData(['me'], user);
      await client.invalidateQueries();
      const redirect = params.get('redirect');
      navigate(
        redirect?.startsWith(user.role === 'ADMIN' ? '/admin' : '/staff')
          ? redirect
          : user.role === 'ADMIN'
            ? '/admin'
            : '/staff',
      );
    },
  });
  if (user) return <Navigate replace to={user.role === 'ADMIN' ? '/admin' : '/staff'} />;
  return (
    <div className="login-layout">
      <div className="login-story">
        <span className="eyebrow">BEHIND A CALMER CAMPUS</span>
        <h2 className="login-story-title">
          A little teamwork.
          <br />
          <span>A better flow.</span>
        </h2>
        <p>Your workspace for helping people get back to their day.</p>
        <div className="login-illustration">
          <div>
            <ShieldCheck size={72} />
          </div>
          <span>Thoughtful service starts here.</span>
        </div>
      </div>
      <section className="login-form panel">
        <span className="login-icon">
          <LockKeyhole size={25} />
        </span>
        <h1>Welcome back.</h1>
        <p>Sign in to your staff or administrator workspace.</p>
        <form onSubmit={handleSubmit((value) => mutation.mutate(value))}>
          <label htmlFor="email">Work email</label>
          <input
            id="email"
            autoComplete="username"
            type="email"
            placeholder="you@college.edu"
            {...register('email')}
          />
          {errors.email && <span className="field-error">{errors.email.message}</span>}
          <label htmlFor="password">Password</label>
          <input
            id="password"
            autoComplete="current-password"
            type="password"
            placeholder="Enter your password"
            {...register('password')}
          />
          {errors.password && <span className="field-error">{errors.password.message}</span>}
          <ErrorMessage error={mutation.error} />
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Signing in…' : 'Sign in to workspace'}
            <ArrowRight size={17} />
          </Button>
        </form>
        {isDemo && (
          <div className="demo-credentials">
            <strong>Preview credentials</strong>
            <span>admin@queueflow.demo</span>
            <span>staff@queueflow.demo</span>
            <code>QueueFlowDemo!1</code>
            <small>Preview accounts only. Production uses database users.</small>
          </div>
        )}
        <div className="small-note">
          <ShieldCheck size={14} />
          Access is limited to authorised team members.
        </div>
      </section>
    </div>
  );
}
