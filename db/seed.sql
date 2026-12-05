-- ROTAS Excellence Awards 2026 - the 30 official categories.
-- Source: "letterhead with categories.docx". Re-running updates labels in place.

insert into categories (slug, group_key, sort_order, is_grand, label_en, award_en, label_fr, award_fr) values
-- EDUCATION (15)
('primary-school',        'education',  1, false, 'Best Primary School',              'ROTAS Golden School Award – Primary',        'Meilleure école primaire',                    'Prix ROTAS École d''Or – Primaire'),
('secondary-school',      'education',  2, false, 'Best Secondary School',            'ROTAS Golden School Award – Secondary',      'Meilleur établissement secondaire',           'Prix ROTAS École d''Or – Secondaire'),
('university',            'education',  3, false, 'Best University',                  'ROTAS University of Excellence Award',       'Meilleure université',                        'Prix ROTAS Université d''Excellence'),
('primary-teacher',       'education',  4, false, 'Best Primary Teacher',             'ROTAS Golden Teacher – Primary',             'Meilleur enseignant du primaire',             'ROTAS Enseignant d''Or – Primaire'),
('secondary-teacher',     'education',  5, false, 'Best Secondary Teacher',           'ROTAS Golden Teacher – Secondary',           'Meilleur enseignant du secondaire',           'ROTAS Enseignant d''Or – Secondaire'),
('university-lecturer',   'education',  6, false, 'Best University Lecturer',         'ROTAS Lecturer of the Year',                 'Meilleur enseignant d''université',           'ROTAS Enseignant universitaire de l''année'),
('primary-pupil',         'education',  7, false, 'Best Primary Pupil',               'ROTAS Little Star Award',                    'Meilleur élève du primaire',                  'Prix ROTAS Petite Étoile'),
('student-science',       'education',  8, false, 'Best Secondary Student – Science', 'ROTAS Science Genius Award',                 'Meilleur élève du secondaire – Sciences',     'Prix ROTAS Génie des Sciences'),
('student-arts',          'education',  9, false, 'Best Secondary Student – Arts',    'ROTAS Arts Genius Award',                    'Meilleur élève du secondaire – Lettres',      'Prix ROTAS Génie des Lettres'),
('university-student',    'education', 10, false, 'Best University Student',          'ROTAS Scholar of the Year',                  'Meilleur étudiant d''université',             'ROTAS Étudiant de l''année'),
('student-entrepreneur',  'education', 11, false, 'Best Student Entrepreneur',        'ROTAS Young CEO Award',                      'Meilleur étudiant entrepreneur',              'Prix ROTAS Jeune PDG'),
('student-leader',        'education', 12, false, 'Best Student Leader',              'ROTAS Student Leader of the Year',           'Meilleur leader étudiant',                    'ROTAS Leader étudiant de l''année'),
('education-sponsor',     'education', 13, false, 'Best Education Sponsor / NGO',     'ROTAS Education Angel Award',                'Meilleur parrain / ONG de l''éducation',      'Prix ROTAS Ange de l''Éducation'),
('school-proprietor',     'education', 14, false, 'Best School Proprietor',           'ROTAS Education Builder Award',              'Meilleur promoteur d''établissement scolaire','Prix ROTAS Bâtisseur de l''Éducation'),
('education-legend',      'education', 15, false, 'Lifetime Education Legend',        'ROTAS Legend of Education – Lifetime',       'Légende de l''éducation',                     'ROTAS Légende de l''Éducation – Carrière'),
-- SOCIAL WELLBEING (15)
('youth-entrepreneur',    'social',    16, false, 'Best Youth Entrepreneur',          'ROTAS Young Hustler Award',                  'Meilleur jeune entrepreneur',                 'Prix ROTAS Jeune Battant'),
('business-woman',        'social',    17, false, 'Best Business Woman – Social Impact','ROTAS Queen of Impact Award',              'Meilleure femme d''affaires – Impact social', 'Prix ROTAS Reine de l''Impact'),
('agri-entrepreneur',     'social',    18, false, 'Best Agricultural Entrepreneur',   'ROTAS Agri Champion Award',                  'Meilleur entrepreneur agricole',              'Prix ROTAS Champion de l''Agriculture'),
('tech-for-good',         'social',    19, false, 'Best Tech for Good',               'ROTAS Tech for Good Award',                  'Meilleure technologie au service du bien',    'Prix ROTAS Tech for Good'),
('health-worker',         'social',    20, false, 'Best Health Worker',               'ROTAS Health Hero Award',                    'Meilleur agent de santé',                     'Prix ROTAS Héros de la Santé'),
('community-volunteer',   'social',    21, false, 'Best Community Volunteer',         'ROTAS Heart of Gold Award',                  'Meilleur bénévole communautaire',             'Prix ROTAS Cœur d''Or'),
('ngo-association',       'social',    22, false, 'Best NGO / Association',           'ROTAS NGO of the Year',                      'Meilleure ONG / association',                 'ROTAS ONG de l''année'),
('environmental-champion','social',    23, false, 'Best Environmental Champion',      'ROTAS Green Champion Award',                 'Meilleur champion de l''environnement',       'Prix ROTAS Champion Vert'),
('artist-social-change',  'social',    24, false, 'Best Artist for Social Change',    'ROTAS Voice of Change Award',                'Meilleur artiste engagé',                     'Prix ROTAS Voix du Changement'),
('female-leader',         'social',    25, false, 'Best Female Leader',               'ROTAS Woman of the Year',                    'Meilleure femme leader',                      'ROTAS Femme de l''année'),
('disability-champion',   'social',    26, false, 'Best Person Living with Disability','ROTAS Unstoppable Award',                   'Meilleure personne vivant avec un handicap',  'Prix ROTAS Inarrêtable'),
('sports-personality',    'social',    27, false, 'Best Sports Personality',          'ROTAS Sports Star Award',                    'Meilleure personnalité sportive',             'Prix ROTAS Star du Sport'),
('media-for-education',   'social',    28, false, 'Best Media for Education',         'ROTAS Media for Good Award',                 'Meilleur média pour l''éducation',            'Prix ROTAS Média Utile'),
('parent-pta',            'social',    29, false, 'Best Parent / PTA Champion',       'ROTAS Super Parent Award',                   'Meilleur parent / champion APE',              'Prix ROTAS Super Parent'),
('personality-of-year',   'social',    30, true,  'ROTAS Personality of the Year',    'ROTAS GRAND PRIZE – Personality of the Year','Personnalité ROTAS de l''année',             'GRAND PRIX ROTAS – Personnalité de l''année')
on conflict (slug) do update set
  group_key = excluded.group_key, sort_order = excluded.sort_order, is_grand = excluded.is_grand,
  label_en = excluded.label_en, award_en = excluded.award_en,
  label_fr = excluded.label_fr, award_fr = excluded.award_fr;

-- Default calendar (Africa/Douala, UTC+1). Only filled while still empty;
-- after that the admin Settings page owns these values.
update settings set
  nominations_open_at  = coalesce(nominations_open_at,  '2026-12-01 00:00:00+01'),
  nominations_close_at = coalesce(nominations_close_at, '2026-12-07 23:59:59+01'),
  voting_open_at       = coalesce(voting_open_at,       '2026-12-15 00:00:00+01'),
  voting_close_at      = coalesce(voting_close_at,      '2027-01-12 23:59:59+01'),
  ceremony_at          = coalesce(ceremony_at,          '2027-01-24 18:00:00+01'),
  ceremony_venue       = coalesce(ceremony_venue,       'Krystal Palace, Douala')
where id;
