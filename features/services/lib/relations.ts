import type { ID, Professional, Service } from "@/types/domain"
import { api } from "@/mocks/repositories"

/**
 * Eligibility is stored on both sides (`service.professionalIds` and `professional.serviceIds`)
 * and the availability engine requires both, so every edit keeps them in sync.
 */
export async function syncProfessionalsForService(serviceId: ID, professionalIds: ID[], professionals: Professional[]) {
  for (const pro of professionals) {
    const should = professionalIds.includes(pro.id)
    const has = pro.serviceIds.includes(serviceId)
    if (should && !has) await api.professionals.update(pro.id, { serviceIds: [...pro.serviceIds, serviceId] })
    if (!should && has) await api.professionals.update(pro.id, { serviceIds: pro.serviceIds.filter((id) => id !== serviceId) })
  }
}

export async function syncServicesForProfessional(professionalId: ID, serviceIds: ID[], services: Service[]) {
  for (const svc of services) {
    const should = serviceIds.includes(svc.id)
    const has = svc.professionalIds.includes(professionalId)
    if (should && !has) await api.services.update(svc.id, { professionalIds: [...svc.professionalIds, professionalId] })
    if (!should && has) await api.services.update(svc.id, { professionalIds: svc.professionalIds.filter((id) => id !== professionalId) })
  }
}

export const totalMinutes = (s: Pick<Service, "durationMin" | "prepMin" | "cleanupMin">) => s.durationMin + s.prepMin + s.cleanupMin
