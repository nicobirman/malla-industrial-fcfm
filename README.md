# Malla Curricular Interactiva — Ingeniería Civil Industrial (FCFM · U. de Chile)

Aplicación web interactiva para planificar y seguir tu avance en la malla curricular de **Ingeniería Civil Industrial** del Departamento de Ingeniería Industrial (DII), FCFM — Universidad de Chile.

## Funcionalidades

- **Seguimiento interactivo de los 59 ramos (337 créditos):** Plan Común (120 cr), Licenciatura (127 cr) y Especialidad (90 cr), incluyendo seguimiento del requisito `CR300`.
- **Visualización de prerrequisitos y desbloqueos:** flechas dinámicas al pasar el cursor, contador `Abre N` en ramos disponibles y modo `Cursando` para planificar el semestre en curso.
- **Proyección semestre a semestre (1 semestre = 0,5 años) y simulador de reprobación:** calcula tu fecha estimada de egreso según año de ingreso y carga (18 a 42 cr/sem) y permite simular el impacto de reprobar ramos.
- **Integración con Guía DII 2026:** requisitos actualizados de Práctica Profesional I (`IN4191`), selector de los 9 cursos de Especialización (4 de 9), personalización de Electivos y Formación Integral, y modal de referencia rápida.
- **Modo Claro y Modo Oscuro**, guardado automático en `localStorage` y **Exportar / Importar JSON**.

## Desarrollo local

```bash
npm install
npm run dev
```

## Compilación para producción

```bash
npm run build
```
