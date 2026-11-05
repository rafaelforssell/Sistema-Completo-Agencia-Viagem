import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { agenciaApi } from "@/lib/api/agencia";
import { ApiError } from "@/lib/http";
import type { Agencia, AgenciaInput } from "@/types/entities";

const agenciaKey = ["agencia"] as const;

export function useAgencia() {
  return useQuery({ queryKey: agenciaKey, queryFn: agenciaApi.obter });
}

function useMutacaoAgencia<T>(fn: (input: T) => Promise<Agencia>, mensagem: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (agencia) => {
      queryClient.setQueryData(agenciaKey, agencia);
      toast.success(mensagem);
    },
    onError: (error: ApiError) => toast.error(error.message),
  });
}

export const useSalvarAgencia = () =>
  useMutacaoAgencia((input: AgenciaInput) => agenciaApi.salvar(input), "Dados da agência salvos.");

export const useEnviarLogo = () =>
  useMutacaoAgencia((arquivo: File) => agenciaApi.enviarLogo(arquivo), "Logo atualizada.");

export const useRemoverLogo = () => useMutacaoAgencia(() => agenciaApi.removerLogo(), "Logo removida.");
