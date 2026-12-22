export const emailTemplates: Record<string, [string, string]> = {
  received: ['Recibimos tu solicitud', 'El taller revisará tu solicitud. Te avisaremos por correo cuando tu pedido entre en fabricación.'],
  quote: ['Tu cotización está lista', 'El taller confirmó el importe de tu pedido. Te contactaremos para coordinar el abono.'],
  deposit: ['Abono confirmado', 'Tu abono quedó registrado y el pedido está en la agenda del taller.'],
  making: ['Comenzó la fabricación', 'Estamos trabajando en tu lámpara.'],
  ready: ['Tu lámpara está lista', 'El taller coordinará contigo la entrega y el saldo pendiente.'],
  delivered: ['Pedido entregado', 'Gracias por elegir F de Francisca.'],
  schedule: ['Nueva fecha de entrega', 'El taller actualizó la fecha de entrega de tu pedido.']
};
