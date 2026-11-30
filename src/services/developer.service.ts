import { AppError, getErrorMessage, unwrap } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import type {
  Database,
  DeveloperProfileRow,
  DeveloperSkillRow,
  Json,
  SkillRow,
} from '@/types/database'

type Tables = Database['public']['Tables']
type ChildTable = 'education' | 'work_experience' | 'portfolio_projects' | 'certificates' | 'achievements'

export type DeveloperSkillWithSkill = DeveloperSkillRow & { skill: Pick<SkillRow, 'id' | 'name' | 'category'> }

export const developerService = {
  async getProfile(userId: string): Promise<DeveloperProfileRow | null> {
    return unwrap(await supabase.from('developer_profiles').select('*').eq('user_id', userId).maybeSingle())
  },

  async updateProfile(userId: string, patch: Omit<Tables['developer_profiles']['Update'], 'user_id'>) {
    return unwrap(await supabase.from('developer_profiles').update(patch).eq('user_id', userId).select('*').single())
  },

  /** Отмечает шаг как пройденный и сохраняет текущий шаг */
  async markStep(userId: string, step: number, completed: number[]) {
    const next = Array.from(new Set([...completed, step])).sort((a, b) => a - b)
    return developerService.updateProfile(userId, {
      completed_steps: next,
      current_step: Math.min(10, step + 1),
    })
  },

  async updateLinks(userId: string, links: Record<string, string>) {
    return developerService.updateProfile(userId, { links: links as Json })
  },

  // --- Навыки ----------------------------------------------------------------
  async listSkillCatalog(): Promise<SkillRow[]> {
    return unwrap(await supabase.from('skills').select('*').order('name')) ?? []
  },

  async listMySkills(userId: string): Promise<DeveloperSkillWithSkill[]> {
    const rows = unwrap(
      await supabase
        .from('developer_skills')
        .select('*, skill:skills(id, name, category)')
        .eq('user_id', userId)
        .order('created_at'),
    )
    return (rows ?? []) as unknown as DeveloperSkillWithSkill[]
  },

  async getOrCreateSkill(name: string, category: string): Promise<SkillRow> {
    const { data, error } = await supabase.rpc('get_or_create_skill', { p_name: name, p_category: category })
    if (error) throw new AppError(getErrorMessage(error))
    return data as SkillRow
  },

  async addSkill(
    userId: string,
    input: { skillId: string; level: DeveloperSkillRow['level']; years: number | null; wantsToLearn: boolean },
  ) {
    const { error } = await supabase.from('developer_skills').insert({
      user_id: userId,
      skill_id: input.skillId,
      level: input.level,
      years_experience: input.years,
      wants_to_learn_more: input.wantsToLearn,
    })
    if (error) {
      if (/duplicate key/i.test(error.message)) throw new AppError('Этот навык уже добавлен')
      throw new AppError(getErrorMessage(error))
    }
  },

  async updateSkill(id: string, patch: Tables['developer_skills']['Update']) {
    unwrap(await supabase.from('developer_skills').update(patch).eq('id', id).select('id').single())
  },

  async removeSkill(id: string) {
    unwrap(await supabase.from('developer_skills').delete().eq('id', id))
  },

  // --- Универсальный CRUD для разделов анкеты --------------------------------
  async list<T extends ChildTable>(table: T, userId: string): Promise<Tables[T]['Row'][]> {
    const order = table === 'portfolio_projects' ? 'sort_order' : 'created_at'
    // таблицы-разделы имеют одинаковую форму (id, user_id), поэтому для типизации запроса используем одну из них
    const res = await supabase.from(table as 'education').select('*').eq('user_id', userId).order(order as 'created_at', { ascending: true })
    return (unwrap(res) ?? []) as unknown as Tables[T]['Row'][]
  },

  async insert<T extends ChildTable>(table: T, row: Tables[T]['Insert']): Promise<Tables[T]['Row']> {
    // Обобщённые таблицы: TypeScript не может сузить union, поэтому приводим тип
    const res = await supabase.from(table as 'education').insert(row as never).select('*').single()
    return unwrap(res) as unknown as Tables[T]['Row']
  },

  async update<T extends ChildTable>(table: T, id: string, patch: Tables[T]['Update']): Promise<Tables[T]['Row']> {
    const res = await supabase.from(table as 'education').update(patch as never).eq('id', id).select('*').single()
    return unwrap(res) as unknown as Tables[T]['Row']
  },

  async remove(table: ChildTable, id: string) {
    unwrap(await supabase.from(table as 'education').delete().eq('id', id))
  },
}
