import { http } from "@/lib/http";
import type { Agencia, AgenciaInput } from "@/types/entities";

export const agenciaApi = {
  obter: () => http.get<Agencia>("/agencia"),
  salvar: (input: AgenciaInput) => http.put<Agencia>("/agencia", input),
  enviarLogo: (arquivo: File) => {
    const formData = new FormData();
    formData.append("arquivo", arquivo);
    return http.post<Agencia>("/agencia/logo", formData);
  },
  removerLogo: () => http.delete<Agencia>("/agencia/logo"),
};
