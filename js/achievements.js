// Достижения вычисляются только из реальных данных прохождения.
import { state, doneDays, recordAch } from './store.js';
import { stages, stageDays } from './content.js';

const stageDone = (id) => {
  const s = stages().find((x) => x.id === id);
  return !!s && stageDays(s).every((n) => state.days[n]?.done);
};

export const ACHIEVEMENTS = [
  { id: 'first', icon: 'flag', title: 'Первый шаг', desc: 'Завершён первый день', test: () => doneDays().length >= 1 },
  { id: 'd3', icon: 'bolt', title: 'Разгон', desc: 'Завершено 3 дня', test: () => doneDays().length >= 3 },
  { id: 'd7', icon: 'calendar', title: 'Неделя', desc: 'Завершено 7 дней', test: () => doneDays().length >= 7 },
  { id: 'd15', icon: 'progress', title: 'Половина пути', desc: 'Завершено 15 дней', test: () => doneDays().length >= 15 },
  { id: 'd22', icon: 'goal', title: 'Финишная прямая', desc: 'Завершено 22 дня', test: () => doneDays().length >= 22 },
  { id: 'd30', icon: 'trophy', title: 'ВЫШЕ', desc: 'Завершены все 30 дней', test: () => doneDays().length >= 30 },
  { id: 'st_mindset', icon: 'mind', title: 'Мышление пройдено', desc: 'Завершён первый этап', test: () => stageDone('mindset') },
  { id: 'st_discipline', icon: 'discipline', title: 'Дисциплина пройдена', desc: 'Завершён второй этап', test: () => stageDone('discipline') },
  { id: 'st_finance', icon: 'finance', title: 'Финансы пройдены', desc: 'Завершён третий этап', test: () => stageDone('finance') },
  { id: 'st_learning', icon: 'learn', title: 'Самообразование пройдено', desc: 'Завершён четвёртый этап', test: () => stageDone('learning') },
  { id: 'return', icon: 'refresh', title: 'Возвращение', desc: 'Вернулся к программе после перерыва', test: () => !!state.flags.returned },
  { id: 'note', icon: 'note', title: 'Свои слова', desc: 'Добавлена первая заметка или рефлексия', test: () => !!state.flags.wroteNote },
];

/** Проверить и зафиксировать новые достижения; вернуть список новых */
export function checkAchievements() {
  const fresh = [];
  for (const a of ACHIEVEMENTS) if (a.test() && recordAch(a.id)) fresh.push(a);
  return fresh;
}
export const earned = () => ACHIEVEMENTS.filter((a) => state.achAt[a.id]).sort((a, b) => state.achAt[b.id].localeCompare(state.achAt[a.id]));
export const unseen = () => earned().filter((a) => !state.seenAch.includes(a.id));
