import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/** Mapa categoria → subcategoria do centro de custo (só agrupamento de exibição). */
export function useExpenseSubcategories(schoolId: string) {
  const qc = useQueryClient();
  const key = ['expense-subcategory-map', schoolId];
  const q = useQuery({
    queryKey: key,
    enabled: !!schoolId,
    queryFn: async () => {
      const { data, error } = await supabase.from('expense_subcategory_map').select('categoria_key, subcategoria').eq('school_id', schoolId);
      if (error) throw error;
      return new Map((data || []).map(r => [r.categoria_key, r.subcategoria]));
    },
  });
  const save = useMutation({
    mutationFn: async ({ categoriaKey, subcategoria }: { categoriaKey: string; subcategoria: string | null }) => {
      if (!subcategoria) {
        const { error } = await supabase.from('expense_subcategory_map').delete().eq('school_id', schoolId).eq('categoria_key', categoriaKey);
        if (error) throw error;
        return;
      }
      const { error } = await supabase.from('expense_subcategory_map')
        .upsert({ school_id: schoolId, categoria_key: categoriaKey, subcategoria, updated_at: new Date().toISOString() }, { onConflict: 'school_id,categoria_key' });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });
  return { mapa: q.data || new Map<string, string>(), save };
}
