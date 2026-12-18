from ...viam_models import OrganizationalPerson

from .establishment_validators import StepValidationError

from .committee_engine import (
    SPECIALTIES,
    evaluate_for_request,
    calculate_quorum,
    required_votes,
)


def validate_committee(governance, payload):

    def fail(field, message):
        raise StepValidationError({field: message})

    def valid_id(value):
        return (
            type(value) is int
            and 0 < value <= 9223372036854775807
        )

    if not isinstance(payload, dict):
        fail("committee", "ساختار کمیته معتبر نیست")

    if not governance.organization_id:
        fail("committee", "سازمان مشخص نیست")

    name = payload.get("committeeName")

    if (
        not isinstance(name, str)
        or not name.strip()
        or len(name.strip()) > 255
    ):
        fail("committeeName", "نام کمیته معتبر نیست")

    chair = payload.get("chairPersonId")
    secretary = payload.get("secretaryPersonId")

    if not valid_id(chair):
        fail("chairPersonId", "رئیس کمیته را انتخاب کنید")

    if not valid_id(secretary):
        fail("secretaryPersonId", "دبیر کمیته را انتخاب کنید")

    if chair == secretary:
        fail(
            "secretaryPersonId",
            "رئیس و دبیر باید اشخاص متفاوت باشند"
        )

    secretary_vote = payload.get(
        "secretaryHasVotingRight"
    )

    if type(secretary_vote) is not bool:
        fail(
            "secretaryHasVotingRight",
            "وضعیت حق رای دبیر مشخص نیست"
        )

    members = payload.get("members")

    if not isinstance(members, list) or len(members) > 100:
        fail("members", "فهرست اعضا معتبر نیست")

    def validate_specialties(field):
        values = payload.get(field, [])

        if (
            not isinstance(values, list)
            or not all(
                isinstance(code, str)
                and code in SPECIALTIES
                for code in values
            )
            or len(set(values)) != len(values)
        ):
            fail(field, "تخصص‌های انتخابی معتبر نیست")

        return values

    assignments = [
        {
            "personId": chair,
            "role": "chair",
            "specialties": validate_specialties(
                "chairSpecialties"
            ),
            "hasVotingRight": True,
        },
        {
            "personId": secretary,
            "role": "secretary",
            "specialties": validate_specialties(
                "secretarySpecialties"
            ),
            "hasVotingRight": secretary_vote,
        },
    ]

    used_ids = {chair, secretary}

    for index, member in enumerate(members):

        field = f"members.{index}"

        if not isinstance(member, dict):
            fail(field, "ساختار عضو معتبر نیست")

        person_id = member.get("personId")
        role = member.get("role")
        specialties = member.get("specialties")
        voting = member.get("hasVotingRight")

        if not valid_id(person_id):
            fail(field, "شناسه شخص معتبر نیست")

        if person_id in used_ids:
            fail(field, "شخص تکراری در کمیته")

        if role not in ("member", "advisor"):
            fail(field, "نقش عضو معتبر نیست")

        if type(voting) is not bool:
            fail(field, "وضعیت حق رای مشخص نیست")

        if role == "advisor" and voting:
            fail(field, "مشاور حق رای ندارد")

        if (
            not isinstance(specialties, list)
            or not all(
                isinstance(code, str)
                and code in SPECIALTIES
                for code in specialties
            )
            or len(set(specialties)) != len(specialties)
        ):
            fail(field, "تخصص‌های عضو معتبر نیست")

        used_ids.add(person_id)

        assignments.append({
            "personId": person_id,
            "role": role,
            "specialties": specialties,
            "hasVotingRight": voting,
        })

    persons = {
        person.pk: person
        for person in OrganizationalPerson.objects.filter(
            organization_id=governance.organization_id,
            is_active=True,
            pk__in=used_ids,
        )
    }

    if set(persons) != used_ids:
        fail(
            "members",
            "یک یا چند شخص نامعتبر، غیرفعال یا خارج از سازمان هستند"
        )

    for assignment in assignments:

        person = persons[assignment["personId"]]
        role = assignment["role"]

        if person.affiliation_type == "external":
            if role != "advisor":
                fail(
                    "members",
                    "شخص برون‌سازمانی فقط می‌تواند مشاور باشد"
                )

        assignment.update({
            "fullName": person.full_name,
            "position": person.position,
            "affiliationType": person.affiliation_type,
        })

    voter_count = sum(
        item["hasVotingRight"]
        for item in assignments
    )

    if voter_count < 3:
        fail(
            "members",
            "حداقل سه عضو دارای حق رای لازم است"
        )

    rule = payload.get("votingRule")

    if rule not in (
        "majority", "two_thirds", "consensus"
    ):
        fail("votingRule", "قاعده رای‌گیری معتبر نیست")

    if payload.get("accepted") is not True:
        fail("accepted", "ساختار کمیته باید تایید شود")

    recommendation = evaluate_for_request(governance)

    covered = {
        specialty
        for item in assignments
        for specialty in item["specialties"]
    }

    missing = [
        item
        for item in recommendation["specialties"]
        if item["code"] not in covered
    ]

    warnings = []

    if voter_count < recommendation[
        "recommendedMinimumVoters"
    ]:
        warnings.append(
            "تعداد اعضای دارای رای کمتر از پیشنهاد موتور است"
        )

    if missing:
        warnings.append(
            "برخی تخصص‌های پیشنهادی هنوز پوشش داده نشده‌اند"
        )

    return {
        "schemaVersion": 2,
        "committeeName": name.strip(),
        "chairPersonId": chair,
        "secretaryPersonId": secretary,
        "secretaryHasVotingRight": secretary_vote,
        "assignments": assignments,
        "memberCount": len(assignments),
        "voterCount": voter_count,
        "quorumRule": "absolute_majority",
        "quorum": calculate_quorum(voter_count),
        "votingRule": rule,
        "requiredVotesAtFullAttendance": required_votes(
            voter_count, rule
        ),
        "meetingFrequency": recommendation[
            "meetingFrequency"
        ],
        "reportingAuthority": recommendation[
            "reportingAuthority"
        ],
        "policies": recommendation["policies"],
        "missingSpecialties": missing,
        "warnings": warnings,
        "recommendation": recommendation,
        "activationStatus": "pending_approval",
        "accepted": True,
    }
