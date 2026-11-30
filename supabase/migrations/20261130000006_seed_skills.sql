-- =============================================================================
-- ЭТАП 1. Базовый справочник навыков
-- =============================================================================
insert into public.skills (name, slug, category, is_system) values
  -- Frontend
  ('HTML', 'html', 'frontend', true),
  ('CSS', 'css', 'frontend', true),
  ('JavaScript', 'javascript', 'frontend', true),
  ('TypeScript', 'typescript', 'frontend', true),
  ('React', 'react', 'frontend', true),
  ('Next.js', 'next.js', 'frontend', true),
  ('Vue', 'vue', 'frontend', true),
  ('Angular', 'angular', 'frontend', true),
  ('Tailwind CSS', 'tailwind-css', 'frontend', true),
  ('Svelte', 'svelte', 'frontend', true),
  -- Backend
  ('Node.js', 'node.js', 'backend', true),
  ('Express', 'express', 'backend', true),
  ('NestJS', 'nestjs', 'backend', true),
  ('PHP', 'php', 'backend', true),
  ('Laravel', 'laravel', 'backend', true),
  ('Python', 'python', 'backend', true),
  ('Django', 'django', 'backend', true),
  ('FastAPI', 'fastapi', 'backend', true),
  ('Java', 'java', 'backend', true),
  ('Spring', 'spring', 'backend', true),
  ('Go', 'go', 'backend', true),
  ('C#', 'c#', 'backend', true),
  ('.NET', '.net', 'backend', true),
  -- Database
  ('PostgreSQL', 'postgresql', 'database', true),
  ('MySQL', 'mysql', 'database', true),
  ('MongoDB', 'mongodb', 'database', true),
  ('Redis', 'redis', 'database', true),
  ('Supabase', 'supabase', 'database', true),
  ('Firebase', 'firebase', 'database', true),
  -- Mobile
  ('Flutter', 'flutter', 'mobile', true),
  ('React Native', 'react-native', 'mobile', true),
  ('Kotlin', 'kotlin', 'mobile', true),
  ('Swift', 'swift', 'mobile', true),
  -- DevOps / tools
  ('Git', 'git', 'tools', true),
  ('GitHub', 'github', 'tools', true),
  ('Docker', 'docker', 'devops', true),
  ('Linux', 'linux', 'devops', true),
  ('AWS', 'aws', 'devops', true),
  ('Kubernetes', 'kubernetes', 'devops', true),
  ('CI/CD', 'ci/cd', 'devops', true),
  -- Design
  ('Figma', 'figma', 'design', true),
  ('Photoshop', 'photoshop', 'design', true),
  ('Illustrator', 'illustrator', 'design', true),
  -- Data / AI
  ('TensorFlow', 'tensorflow', 'data', true),
  ('PyTorch', 'pytorch', 'data', true),
  ('Pandas', 'pandas', 'data', true),
  ('SQL', 'sql', 'data', true)
on conflict (slug) do update set is_system = true, category = excluded.category, name = excluded.name;
