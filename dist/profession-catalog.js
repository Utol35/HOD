(() => {
  'use strict';

  function bind(section,{icon,escape,onSelect}) {
    const {fields,search} = window.HodProfessions;
    const trigger = section.querySelector('.gc-professions-open');
    const dialog = document.createElement('dialog');
    dialog.className = 'gc-professions';
    dialog.setAttribute('aria-labelledby','gc-professions-title');
    dialog.innerHTML = '<div class="gc-professions-header">' +
      '<h2 id="gc-professions-title">Каталог профессий</h2>' +
      '<button type="button" class="gc-professions-close" aria-label="Закрыть каталог">' + icon('x',20) + '</button></div>' +
      '<p class="gc-professions-hint"></p>' +
      '<div class="gc-professions-filters">' +
      '<label>Поиск<input type="search" maxlength="100" placeholder="Например, аналитик или монтаж" autofocus></label>' +
      '<label>Направление<select><option value="">Все направления</option>' +
      Object.entries(fields).map(([id,name]) => '<option value="' + escape(id) + '">' + escape(name) + '</option>').join('') +
      '</select></label></div>' +
      '<p class="gc-professions-status" role="status"></p><ul class="gc-professions-results"></ul>';
    section.append(dialog);

    const input = dialog.querySelector('input');
    const filter = dialog.querySelector('select');
    const results = dialog.querySelector('.gc-professions-results');
    const status = dialog.querySelector('.gc-professions-status');
    const hint = dialog.querySelector('.gc-professions-hint');
    let matches = [];

    function programMarkup(entry) {
      const {program} = entry;
      const coreHours = program.core.reduce((sum,node)=>sum+node.hours,0);
      const paths = program.branches.map(branch => '<li><strong>'+escape(branch.name)+' · '+branch.hours+
        ' ч</strong><br>'+escape(branch.deliverable)+'</li>').join('');
      const shared = [...new Set(program.core.flatMap(node=>node.skills))].map(id=>window.HodCareerData.sharedSkills[id]);
      const links = window.HodCareerData.transitions.filter(link=>link.from===entry.id);
      return '<details><summary>Программа и специализации</summary><p>'+escape(program.entry)+'</p>'+
        '<p><strong>Ядро '+coreHours+' ч</strong> · ориентир '+program.weeklyHours+' ч/нед.</p>'+
        '<ol>'+program.core.map(node=>'<li>'+escape(node.name)+' · '+node.hours+' ч</li>').join('')+'</ol>'+
        '<p>'+escape(program.assessment)+'</p><p><strong>Ветки на выбор</strong></p><ul>'+paths+'</ul>'+
        '<p>'+escape(program.dependencies)+'</p>'+
        (shared.length?'<p><strong>Общие навыки и зачёт</strong></p><ul>'+
          shared.map(skill=>'<li><strong>'+escape(skill.name)+'</strong><br>'+escape(skill.assessment)+'</li>').join('')+'</ul>':'')+
        (links.length?'<p><strong>Переходы</strong></p><ul>'+links.map(link=>'<li><strong>'+
          escape(link.label)+' · '+link.hours+' ч</strong><br>'+escape(link.skills)+'<br>'+escape(link.deliverable)+'</li>').join('')+'</ul>':'')+
        '</details>';
    }

    function update() {
      const needsStudent = section.dataset.studentSelected === 'false';
      const action = needsStudent ? 'Выбрать профессию' : 'Начать трек';
      hint.textContent = needsStudent
        ? 'Выберите профессию, затем укажите ученика в конструкторе.'
        : 'Посмотрите, какие рабочие задачи можно попробовать в треке.';
      matches = search(input.value,filter.value);
      status.textContent = matches.length ? 'Найдено: ' + matches.length : 'Ничего не найдено. Измените запрос или направление.';
      results.innerHTML = matches.map(entry => '<li class="gc-profession-card">' +
        '<p class="gc-profession-field">' + escape(fields[entry.field]) + '</p>' +
        '<h3>' + escape(entry.name) + '</h3><p>' + escape(entry.intro) + '</p>' +
        '<ul aria-label="Примеры работ">' + entry.examples.map(example => '<li>' + escape(example) + '</li>').join('') + '</ul>' +
        programMarkup(entry) + '<button type="button" class="gc-profession-start" data-profession="' + escape(entry.id) + '" aria-label="' +
        escape(action + ' · ' + entry.name) + '">' + escape(action) + '</button></li>').join('');
    }

    trigger.addEventListener('click', () => {
      update();
      dialog.showModal();
    });
    dialog.querySelector('.gc-professions-close').addEventListener('click', () => dialog.close());
    input.addEventListener('input',update);
    filter.addEventListener('change',update);
    results.addEventListener('click', event => {
      const button = event.target.closest('[data-profession]');
      const entry = button && matches.find(item => item.id === button.dataset.profession);
      if (!entry) return;
      dialog.close();
      onSelect(entry.goal);
    });
  }

  window.HodProfessionCatalog = {bind};
})();
